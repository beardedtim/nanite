import type { Note } from "./note";

/** Where notes are kept. Every call may reject if storage fails. */
export interface NotesRepository {
  readonly list: () => Promise<readonly Note[]>;
  /** Resolves `undefined` when no note has this ID. */
  readonly get: (id: string) => Promise<Note | undefined>;
  /** Inserts the note, or replaces the one with the same ID. */
  readonly save: (note: Note) => Promise<void>;
  /** Removes the note. Removing a missing ID is not an error. */
  readonly delete: (id: string) => Promise<void>;
}

/** The current time, as a UTC ISO 8601 string. A port so tests can fix it. */
export interface Clock {
  readonly now: () => string;
}

/** Fresh, unique note IDs. A port so tests get predictable ones. */
export interface IdGenerator {
  readonly next: () => string;
}
