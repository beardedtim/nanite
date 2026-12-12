import { err, ok, type Result } from "@nanite/lib";
import type {
  Note,
  NotesRepository,
  NotesStorageError,
} from "@nanite/use-cases";
import { z } from "zod";
import { noteToStore, storedNoteSchema } from "../shared/storedNote";

const defaultPrefix = "nanite:notes:";

// Each entry carries a version, so a future format can be told apart from
// this one and migrated instead of misread.
const noteEntrySchema = z.object({
  version: z.literal(1),
  note: storedNoteSchema,
});

type Outcome<T> = Result<T, NotesStorageError>;

// Storage is synchronous and the port is not. A throw here is a bug, since
// storage failures are caught where `Storage` is called, so it becomes a
// rejection.
function settle<T>(run: () => Outcome<T>): Promise<Outcome<T>> {
  return new Promise((resolve) => {
    resolve(run());
  });
}

function describe(cause: unknown): string {
  return cause instanceof Error
    ? `${cause.name}: ${cause.message}`
    : String(cause);
}

// What an entry holds: its note, or why it cannot be read.
type Entry = { readonly note: Note } | { readonly unreadable: string };

function parseEntry(key: string, id: string, raw: string): Entry {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { unreadable: `Stored note "${key}" is not valid JSON.` };
  }
  const parsed = noteEntrySchema.safeParse(json);
  if (!parsed.success) {
    return {
      unreadable: `Stored note "${key}" is not in a format this app reads:\n${z.prettifyError(parsed.error)}`,
    };
  }
  if (parsed.data.note.id !== id) {
    return {
      unreadable: `Stored note "${key}" holds note "${parsed.data.note.id}" instead.`,
    };
  }
  return { note: parsed.data.note };
}

export interface LocalStorageNotesOptions {
  /** Defaults to `window.localStorage`, looked up on each call. */
  readonly storage?: Storage;
  /**
   * Prepended to each note's ID to make its key. Defaults to `nanite:notes:`.
   * End it with a separator no other key uses, so other data is never
   * mistaken for a note. Must not be empty.
   */
  readonly prefix?: string;
}

/**
 * Notes in `localStorage`, one key per note: `${prefix}${id}` holds
 * `{ version: 1, note: {...} }`. Keys without the prefix are ignored.
 *
 * - No keys with the prefix reads as no notes.
 * - An entry is unreadable if it is not JSON, does not match the schema, has
 *   another version, or sits under another note's key. Unreadable entries
 *   are never changed:
 *   - `list` skips them and returns the notes it can read;
 *   - `get` of one is an `unreadable` err whose `detail` names its key;
 *   - `save` over one is the same err, without writing, so a newer version's
 *     or a damaged entry is never overwritten.
 * - `save` of a note that does not match the schema is a `rejected` err,
 *   before writing.
 * - A `Storage` call that throws (a full quota, or localStorage blocked by
 *   the browser) makes that call an `unavailable` err, `list` included. Only
 *   `Storage` calls are caught: a throw from this adapter's own code is a bug
 *   and rejects. Creating the repository only throws for an empty prefix.
 * - Writes touch only the note's own key, so tabs editing different notes do
 *   not interfere. If two tabs edit the same note, the last write wins.
 */
export function createLocalStorageNotesRepository({
  storage,
  prefix = defaultPrefix,
}: LocalStorageNotesOptions = {}): NotesRepository {
  if (prefix === "") {
    // biome-ignore lint/plugin/no-adapter-throw: an empty prefix is a wiring bug in the caller, found when the repository is created, before any storage call.
    throw new Error(
      "The notes key prefix must not be empty, or every key would be read as a note.",
    );
  }

  // The only place storage is touched. It is looked up per call: touching a
  // blocked localStorage throws a SecurityError, which is an outage, not a
  // bug, so it must become an err.
  function fromStorage<T>(use: (current: Storage) => T): Outcome<T> {
    try {
      return ok(use(storage ?? globalThis.localStorage));
    } catch (cause) {
      return err({ kind: "unavailable", detail: describe(cause) });
    }
  }

  function read(id: string): Outcome<Entry | undefined> {
    const key = `${prefix}${id}`;
    const raw = fromStorage((current) => current.getItem(key));
    if (!raw.ok) {
      return raw;
    }
    return ok(raw.value === null ? undefined : parseEntry(key, id, raw.value));
  }

  // The note under this ID, or `undefined` when there is none or it cannot
  // be read: `list` skips unreadable entries.
  function readableNote(id: string): Outcome<Note | undefined> {
    const entry = read(id);
    if (!entry.ok) {
      return entry;
    }
    return ok(
      entry.value !== undefined && "note" in entry.value
        ? entry.value.note
        : undefined,
    );
  }

  function storedKeys(): Outcome<string[]> {
    return fromStorage((current) => {
      const keys: string[] = [];
      for (let index = 0; index < current.length; index += 1) {
        const key = current.key(index);
        if (key !== null) {
          keys.push(key);
        }
      }
      return keys;
    });
  }

  return {
    list: () =>
      settle(() => {
        const keys = storedKeys();
        if (!keys.ok) {
          return keys;
        }
        const notes: Note[] = [];
        for (const key of keys.value.filter((k) => k.startsWith(prefix))) {
          const note = readableNote(key.slice(prefix.length));
          if (!note.ok) {
            return note;
          }
          if (note.value !== undefined) {
            notes.push(note.value);
          }
        }
        return ok(notes);
      }),
    get: (id) =>
      settle(() => {
        const entry = read(id);
        if (!entry.ok) {
          return entry;
        }
        if (entry.value !== undefined && "unreadable" in entry.value) {
          return err({ kind: "unreadable", detail: entry.value.unreadable });
        }
        return ok(entry.value?.note);
      }),
    save: (note) =>
      settle(() => {
        const valid = noteToStore(note);
        if (!valid.ok) {
          return valid;
        }
        const existing = read(valid.value.id);
        if (!existing.ok) {
          return existing;
        }
        if (existing.value !== undefined && "unreadable" in existing.value) {
          return err({ kind: "unreadable", detail: existing.value.unreadable });
        }
        // Typed as the schema's input, so tsc fails if the schema requires a
        // field that Note does not have.
        const entry: z.input<typeof noteEntrySchema> = {
          version: 1,
          note: valid.value,
        };
        // Outside `fromStorage`: a note JSON cannot hold is a bug, not an outage.
        const text = JSON.stringify(entry);
        return fromStorage((current) => {
          current.setItem(`${prefix}${valid.value.id}`, text);
        });
      }),
    delete: (id) =>
      settle(() =>
        fromStorage((current) => {
          current.removeItem(`${prefix}${id}`);
        }),
      ),
  };
}
