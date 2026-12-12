import type { z } from "zod";
import type { NotesEvent } from "./events";
import { noteSchema } from "./note";
import type { NotesRepository } from "./ports";
import { reportingFailures } from "./reportingFailures";

const deleteNoteInputSchema = noteSchema.unwrap().pick({ id: true }).readonly();

async function* deleting(
  input: DeleteNoteInput,
  ports: { readonly notes: NotesRepository },
): AsyncGenerator<NotesEvent, boolean> {
  const parsed = deleteNoteInputSchema.safeParse(input);
  if (!parsed.success) {
    yield {
      type: "notesFailed",
      message: "Could not delete the note because its ID is invalid.",
    };
    return false;
  }
  const { id } = parsed.data;

  yield { type: "notesSaving" };
  const deleted = await ports.notes.delete(id);
  if (!deleted.ok) {
    yield { type: "notesFailed", message: "Could not delete the note." };
    return false;
  }
  yield { type: "noteDeleted", id };
  return true;
}

export type DeleteNoteInput = z.infer<typeof deleteNoteInputSchema>;

/**
 * Removes a note. Returns whether the delete reached storage. Never throws:
 * every failure is reported as `notesFailed`. Run one notes use-case at a
 * time and do not cancel it mid-flight (see `NotesEvent`).
 */
export async function* deleteNote(
  input: DeleteNoteInput,
  ports: { readonly notes: NotesRepository },
): AsyncGenerator<NotesEvent, boolean> {
  return yield* reportingFailures(deleting(input, ports), false);
}
