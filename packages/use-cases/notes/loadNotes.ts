import type { NotesEvent } from "./events";
import type { Note } from "./note";
import type { NotesRepository } from "./ports";
import { reportingFailures } from "./reportingFailures";

async function* loading(ports: {
  readonly notes: NotesRepository;
}): AsyncGenerator<NotesEvent, readonly Note[] | undefined> {
  yield { type: "notesLoading" };
  let notes: readonly Note[];
  try {
    notes = await ports.notes.list();
  } catch {
    yield { type: "notesFailed", message: "Could not load your notes." };
    return undefined;
  }
  yield { type: "notesLoaded", notes };
  return notes;
}

/** Loading takes no options yet; the object keeps every use-case one shape. */
export type LoadNotesInput = Readonly<Record<string, never>>;

/**
 * Reads every note. Returns `undefined` if the repository fails. Never throws:
 * every failure is reported as `notesFailed`.
 */
export async function* loadNotes(
  _input: LoadNotesInput,
  ports: { readonly notes: NotesRepository },
): AsyncGenerator<NotesEvent, readonly Note[] | undefined> {
  return yield* reportingFailures(loading(ports), undefined);
}
