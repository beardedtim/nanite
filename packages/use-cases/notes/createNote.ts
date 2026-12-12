import type { Clock, IdGenerator } from "../system/ports";
import type { NotesEvent } from "./events";
import type { Note } from "./note";
import type { NotesRepository } from "./ports";
import { reportingFailures } from "./reportingFailures";

async function* creating(ports: {
  readonly notes: NotesRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}): AsyncGenerator<NotesEvent, Note | undefined> {
  yield { type: "notesSaving" };
  const now = ports.clock.now();
  const note: Note = {
    id: ports.ids.next(),
    title: "",
    body: "",
    createdAt: now,
    updatedAt: now,
  };
  const saved = await ports.notes.save(note);
  if (!saved.ok) {
    yield { type: "notesFailed", message: "Could not create the note." };
    return undefined;
  }
  yield { type: "noteCreated", note };
  return note;
}

/** New notes always start empty; the object keeps every use-case one shape. */
export type CreateNoteInput = Readonly<Record<string, never>>;

/**
 * Stores a new, empty note. Returns `undefined` if any port fails. Never
 * throws: every failure is reported as `notesFailed`, and a clock or ID
 * source that throws is a bug, reported as `unexpectedNotesFailure`. Run one
 * notes use-case at a time and do not cancel it mid-flight (see `NotesEvent`).
 */
export async function* createNote(
  _input: CreateNoteInput,
  ports: {
    readonly notes: NotesRepository;
    readonly clock: Clock;
    readonly ids: IdGenerator;
  },
): AsyncGenerator<NotesEvent, Note | undefined> {
  return yield* reportingFailures(creating(ports), undefined);
}
