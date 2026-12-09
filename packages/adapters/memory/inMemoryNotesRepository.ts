import type { Note, NotesRepository } from "@nanite/use-cases";
import { noteToStore } from "../shared/storedNote";

/**
 * Notes kept in memory for as long as the repository lives. App tests use it
 * in place of localStorage; it passes the same shared suite, so it behaves
 * the same through the port: saves are validated the same way, and notes are
 * copied in and out, so callers never hold the stored objects.
 */
export function createInMemoryNotesRepository(
  seed: readonly Note[] = [],
): NotesRepository {
  const stored = new Map(seed.map((note) => [note.id, { ...note }]));

  return {
    list: () =>
      Promise.resolve([...stored.values()].map((note) => ({ ...note }))),
    get: (id) => {
      const note = stored.get(id);
      return Promise.resolve(note === undefined ? undefined : { ...note });
    },
    save: (note) =>
      new Promise((resolve) => {
        stored.set(note.id, noteToStore(note));
        resolve();
      }),
    delete: (id) => {
      stored.delete(id);
      return Promise.resolve();
    },
  };
}
