import { ok } from "@nanite/lib";
import type { Note, NotesRepository } from "@nanite/use-cases";
import { noteToStore } from "../shared/storedNote";

// A seed is the test's own data, so an invalid one is a bug in the test.
function seeded(note: Note): Note {
  const valid = noteToStore(note);
  if (!valid.ok) {
    // biome-ignore lint/plugin/no-adapter-throw: the seed is the test's own data, so an invalid one is a bug in the test, not a storage failure.
    throw new Error(
      `Note "${note.id}" cannot be saved:\n${valid.error.reason}`,
    );
  }
  return valid.value;
}

/**
 * Notes kept in memory for as long as the repository lives. App tests use it
 * in place of localStorage; it passes the same shared suite, so it behaves
 * the same through the port. Saves are validated as every adapter validates
 * them (an invalid note is `rejected`), an invalid seed throws, and notes are
 * deep-copied in and out, so callers never share any part of a stored note.
 */
export function createInMemoryNotesRepository(
  seed: readonly Note[] = [],
): NotesRepository {
  const stored = new Map(
    seed.map((note) => [note.id, structuredClone(seeded(note))]),
  );

  return {
    list: () =>
      Promise.resolve(
        ok([...stored.values()].map((note) => structuredClone(note))),
      ),
    get: (id) => {
      const note = stored.get(id);
      return Promise.resolve(
        ok(note === undefined ? undefined : structuredClone(note)),
      );
    },
    save: (note) => {
      const valid = noteToStore(note);
      if (!valid.ok) {
        return Promise.resolve(valid);
      }
      stored.set(note.id, structuredClone(valid.value));
      return Promise.resolve(ok());
    },
    delete: (id) => {
      stored.delete(id);
      return Promise.resolve(ok());
    },
  };
}
