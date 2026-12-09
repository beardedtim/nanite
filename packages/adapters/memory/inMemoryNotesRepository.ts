import type { Note, NotesRepository } from "@nanite/use-cases";
import { noteToStore } from "../shared/storedNote";

/**
 * Notes kept in memory for as long as the repository lives. App tests use it
 * in place of localStorage; it passes the same shared suite, so it behaves
 * the same through the port. Seeds and saves are validated the same way (an
 * invalid seed throws), and notes are deep-copied in and out, so callers
 * never share any part of a stored note.
 */
export function createInMemoryNotesRepository(
  seed: readonly Note[] = [],
): NotesRepository {
  const stored = new Map(
    seed.map((note) => [note.id, structuredClone(noteToStore(note))]),
  );

  return {
    list: () =>
      Promise.resolve(
        [...stored.values()].map((note) => structuredClone(note)),
      ),
    get: (id) => {
      const note = stored.get(id);
      return Promise.resolve(
        note === undefined ? undefined : structuredClone(note),
      );
    },
    save: (note) =>
      new Promise((resolve) => {
        stored.set(note.id, structuredClone(noteToStore(note)));
        resolve();
      }),
    delete: (id) => {
      stored.delete(id);
      return Promise.resolve();
    },
  };
}
