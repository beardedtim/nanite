import { err, ok } from "@nanite/lib";
import type { Note } from "./note";
import type { NotesRepository, NotesStorageError } from "./ports";

/**
 * In-memory ports for the notes use-case tests. Not exported from the
 * package: adapters ship their own fake that runs the shared repository suite.
 * Generic ports (clock, IDs, `drain`) live in `system/testPorts.ts`.
 */

const unavailable: NotesStorageError = {
  kind: "unavailable",
  detail: "storage unavailable",
};

function bug(): never {
  throw new Error("a bug in the repository");
}

export function aNote(overrides: Partial<Note> = {}): Note {
  return {
    id: "note-1",
    title: "Groceries",
    body: "- milk",
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-01T09:00:00.000Z",
    ...overrides,
  };
}

/**
 * Records what reached storage. `failing: "everything"` makes every call
 * return an `unavailable` err; `failing: "writes"` lets reads through and
 * fails saves and deletes.
 */
export function fakeNotesRepository(
  initial: readonly Note[] = [],
  options: { readonly failing?: "everything" | "writes" } = {},
) {
  const stored = new Map(initial.map((note) => [note.id, note]));
  const saved: Note[] = [];
  const deleted: string[] = [];

  function fails(access: "read" | "write"): boolean {
    return (
      options.failing === "everything" ||
      (options.failing === "writes" && access === "write")
    );
  }

  const repository: NotesRepository = {
    list: () =>
      Promise.resolve(
        fails("read") ? err(unavailable) : ok([...stored.values()]),
      ),
    get: (id) =>
      Promise.resolve(fails("read") ? err(unavailable) : ok(stored.get(id))),
    save: (note) => {
      if (fails("write")) {
        return Promise.resolve(err(unavailable));
      }
      saved.push(note);
      stored.set(note.id, note);
      return Promise.resolve(ok());
    },
    delete: (id) => {
      if (fails("write")) {
        return Promise.resolve(err(unavailable));
      }
      deleted.push(id);
      stored.delete(id);
      return Promise.resolve(ok());
    },
  };

  return { repository, saved, deleted, stored };
}

/**
 * A repository whose every method throws: it stands in for a bug, not for
 * storage that fails (that is an `err`, as `fakeNotesRepository` gives).
 */
export const throwingNotesRepository: NotesRepository = {
  list: bug,
  get: bug,
  save: bug,
  delete: bug,
};
