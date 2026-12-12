import type { Result } from "@nanite/lib";
import type { Note } from "./note";

/**
 * Why a `NotesRepository` call could not do what it was asked:
 *
 * - `unavailable`: storage cannot be reached, as when the network is down,
 *   the API answers other than 2xx, or the browser blocks or fills storage.
 * - `rejected`: the note was refused, as when it fails its schema or the API
 *   answers 400; `reason` says why.
 * - `unreadable`: what storage holds or sent fails its schema.
 *
 * `detail` and `reason` are for logs, not for the User.
 */
export type NotesStorageError =
  | { readonly kind: "unavailable"; readonly detail: string }
  | { readonly kind: "rejected"; readonly reason: string }
  | { readonly kind: "unreadable"; readonly detail: string };

/**
 * Where notes are kept. Each call reports an expected failure as an `err`;
 * the promise never rejects for one. A rejection means a bug.
 */
export interface NotesRepository {
  readonly list: () => Promise<Result<readonly Note[], NotesStorageError>>;
  /** `ok(undefined)` when no note has this ID. */
  readonly get: (
    id: string,
  ) => Promise<Result<Note | undefined, NotesStorageError>>;
  /** Inserts the note, or replaces the one with the same ID. */
  readonly save: (note: Note) => Promise<Result<void, NotesStorageError>>;
  /** Removes the note. Removing a missing ID is `ok()`. */
  readonly delete: (id: string) => Promise<Result<void, NotesStorageError>>;
}
