import type { z } from "zod";
import type { Clock } from "../system/ports";
import type { NotesEvent } from "./events";
import { type Note, noteSchema } from "./note";
import type { NotesRepository } from "./ports";
import { reportingFailures } from "./reportingFailures";

const updateNoteInputSchema = noteSchema
  .unwrap()
  .pick({ id: true, title: true, body: true })
  .readonly();

const couldNotSave = "Could not save the note.";

async function* updating(
  input: UpdateNoteInput,
  ports: { readonly notes: NotesRepository; readonly clock: Clock },
): AsyncGenerator<NotesEvent, Note | undefined> {
  const parsed = updateNoteInputSchema.safeParse(input);
  if (!parsed.success) {
    yield {
      type: "notesFailed",
      message: "Could not save the note because its details are invalid.",
    };
    return undefined;
  }
  const { id, title, body } = parsed.data;

  const found = await ports.notes.get(id);
  if (!found.ok) {
    yield { type: "notesFailed", message: couldNotSave };
    return undefined;
  }
  const existing = found.value;
  if (existing === undefined) {
    yield {
      type: "notesFailed",
      message: "Could not save the note because it no longer exists.",
    };
    return undefined;
  }
  if (existing.title === title && existing.body === body) {
    yield { type: "noteUpdated", note: existing };
    return existing;
  }
  yield { type: "notesSaving" };
  const note: Note = {
    ...existing,
    title,
    body,
    updatedAt: ports.clock.now(),
  };
  const saved = await ports.notes.save(note);
  if (!saved.ok) {
    yield { type: "notesFailed", message: couldNotSave };
    return undefined;
  }
  yield { type: "noteUpdated", note };
  return note;
}

export type UpdateNoteInput = z.infer<typeof updateNoteInputSchema>;

/**
 * Replaces a note's title and body and stamps `updatedAt`. An edit that
 * changes nothing is not stored and keeps the old `updatedAt`, so opening and
 * leaving a note does not move it up the list; it still yields `noteUpdated`
 * so `status` settles. Returns `undefined` if the input is invalid, the note
 * does not exist, or a port fails. Never throws: every failure is reported as
 * `notesFailed`, and a clock that throws is a bug, reported as
 * `unexpectedNotesFailure`. Run one notes use-case at a time and do not
 * cancel it mid-flight (see `NotesEvent`).
 */
export async function* updateNote(
  input: UpdateNoteInput,
  ports: { readonly notes: NotesRepository; readonly clock: Clock },
): AsyncGenerator<NotesEvent, Note | undefined> {
  return yield* reportingFailures(updating(input, ports), undefined);
}
