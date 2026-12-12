import type { Note, NotesRepository } from "@nanite/use-cases";
import { z } from "zod";
import { noteToStore, storedNoteSchema } from "../shared/storedNote";

const defaultPrefix = "nanite:notes:";

// Each entry carries a version, so a future format can be told apart from
// this one and migrated instead of misread.
const noteEntrySchema = z.object({
  version: z.literal(1),
  note: storedNoteSchema,
});

// Storage is synchronous. Running each call inside a promise turns what it
// throws into a rejection, which is how the port reports failure.
function attempt<Returned>(run: () => Returned): Promise<Returned> {
  return new Promise((resolve) => {
    resolve(run());
  });
}

// What an entry holds: its note, or why it cannot be read.
type Entry = { readonly note: Note } | { readonly unreadable: Error };

function parseEntry(key: string, id: string, raw: string): Entry {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (cause) {
    return {
      unreadable: new Error(`Stored note "${key}" is not valid JSON.`, {
        cause,
      }),
    };
  }
  const parsed = noteEntrySchema.safeParse(json);
  if (!parsed.success) {
    return {
      unreadable: new Error(
        `Stored note "${key}" is not in a format this app reads:\n${z.prettifyError(parsed.error)}`,
        { cause: parsed.error },
      ),
    };
  }
  if (parsed.data.note.id !== id) {
    return {
      unreadable: new Error(
        `Stored note "${key}" holds note "${parsed.data.note.id}" instead.`,
      ),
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
 *   - `get` of one rejects with an error naming its key;
 *   - `save` over one rejects without writing, so a newer version's or a
 *     damaged entry is never overwritten.
 * - `save` rejects a note that does not match the schema, before writing.
 * - Storage errors (a full quota, or localStorage blocked by the browser)
 *   reject every call, `list` included. Creating the repository only throws
 *   for an empty prefix.
 * - Writes touch only the note's own key, so tabs editing different notes do
 *   not interfere. If two tabs edit the same note, the last write wins.
 */
export function createLocalStorageNotesRepository({
  storage,
  prefix = defaultPrefix,
}: LocalStorageNotesOptions = {}): NotesRepository {
  if (prefix === "") {
    throw new Error(
      "The notes key prefix must not be empty, or every key would be read as a note.",
    );
  }

  // Read per call: touching a blocked localStorage throws a SecurityError,
  // which must reach callers as a rejection.
  function store(): Storage {
    return storage ?? globalThis.localStorage;
  }

  function read(id: string): Entry | undefined {
    const key = `${prefix}${id}`;
    const raw = store().getItem(key);
    return raw === null ? undefined : parseEntry(key, id, raw);
  }

  function storedIds(): string[] {
    const current = store();
    const ids: string[] = [];
    for (let index = 0; index < current.length; index += 1) {
      const key = current.key(index);
      if (key?.startsWith(prefix) === true) {
        ids.push(key.slice(prefix.length));
      }
    }
    return ids;
  }

  return {
    list: () =>
      attempt(() =>
        storedIds().flatMap((id) => {
          const entry = read(id);
          return entry !== undefined && "note" in entry ? [entry.note] : [];
        }),
      ),
    get: (id) =>
      attempt(() => {
        const entry = read(id);
        if (entry !== undefined && "unreadable" in entry) {
          throw entry.unreadable;
        }
        return entry?.note;
      }),
    save: (note) =>
      attempt(() => {
        const valid = noteToStore(note);
        const existing = read(valid.id);
        if (existing !== undefined && "unreadable" in existing) {
          throw existing.unreadable;
        }
        // Typed as the schema's input, so tsc fails if the schema requires a
        // field that Note does not have.
        const entry: z.input<typeof noteEntrySchema> = {
          version: 1,
          note: valid,
        };
        store().setItem(`${prefix}${valid.id}`, JSON.stringify(entry));
      }),
    delete: (id) =>
      attempt(() => {
        store().removeItem(`${prefix}${id}`);
      }),
  };
}
