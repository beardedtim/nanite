import type { Note, NotesRepository } from "@nanite/use-cases";
import { z } from "zod";
import { noteToStore, storedNoteSchema } from "../shared/storedNote";

const defaultNotesKey = "nanite:notes";

// One versioned document holds every note, so a future format can be told
// apart from this one and migrated instead of misread.
const notesFileSchema = z.object({
  version: z.literal(1),
  notes: z.array(storedNoteSchema),
});

type NotesFile = z.infer<typeof notesFileSchema>;

// Storage is synchronous. Running each call inside a promise turns what it
// throws into a rejection, which is how the port reports failure.
function attempt<Result>(run: () => Result): Promise<Result> {
  return new Promise((resolve) => {
    resolve(run());
  });
}

export interface LocalStorageNotesOptions {
  /** Defaults to `window.localStorage`, looked up on each call. */
  readonly storage?: Storage;
  /** Defaults to `nanite:notes`. */
  readonly key?: string;
}

/**
 * Notes in `localStorage`, under one key as `{ version: 1, notes: [...] }`.
 *
 * - A missing key reads as no notes.
 * - Data that is not JSON, does not match the schema, or has another version
 *   makes every call reject, writes included. The data is left untouched so
 *   the user's notes are never overwritten by a misread.
 * - `save` rejects a note that does not match the schema, before writing.
 * - Storage errors (a full quota, or localStorage blocked by the browser)
 *   reject; creating the repository never throws.
 * - Single tab only: every write reads, changes and rewrites the whole
 *   document, so two tabs writing at once can lose each other's changes.
 */
export function createLocalStorageNotesRepository({
  storage,
  key = defaultNotesKey,
}: LocalStorageNotesOptions = {}): NotesRepository {
  // Read per call: touching a blocked localStorage throws a SecurityError,
  // which must reach callers as a rejection.
  function store(): Storage {
    return storage ?? globalThis.localStorage;
  }

  function read(): NotesFile["notes"] {
    const raw = store().getItem(key);
    if (raw === null) {
      return [];
    }
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch (cause) {
      throw new Error(`Stored notes under "${key}" are not valid JSON.`, {
        cause,
      });
    }
    const parsed = notesFileSchema.safeParse(json);
    if (!parsed.success) {
      throw new Error(
        `Stored notes under "${key}" are not in a format this app reads:\n${z.prettifyError(parsed.error)}`,
        { cause: parsed.error },
      );
    }
    return parsed.data.notes;
  }

  function write(notes: Note[]): void {
    // Typed as the schema's input, so tsc fails if the schema requires a field
    // that Note does not have.
    const file: z.input<typeof notesFileSchema> = { version: 1, notes };
    store().setItem(key, JSON.stringify(file));
  }

  return {
    list: () => attempt(read),
    get: (id) => attempt(() => read().find((note) => note.id === id)),
    save: (note) =>
      attempt(() => {
        const valid = noteToStore(note);
        const notes = read();
        const index = notes.findIndex((stored) => stored.id === valid.id);
        write(index === -1 ? [...notes, valid] : notes.with(index, valid));
      }),
    delete: (id) =>
      attempt(() => {
        write(read().filter((note) => note.id !== id));
      }),
  };
}
