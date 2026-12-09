import type { Note, NotesRepository } from "@nanite/use-cases";
import { page } from "vitest/browser";

// Test support for the notes journeys, not a test file.

export const groceries: Note = {
  id: "n1",
  title: "Groceries",
  body: "Milk",
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
};

export const plans: Note = {
  id: "n2",
  title: "Plans",
  body: "",
  createdAt: "2026-12-02T09:00:00.000Z",
  updatedAt: "2026-12-02T09:00:00.000Z",
};

// Long enough for the autosave debounce to settle; polling retries until then.
export const settled = { timeout: 3000 };

// Chakra portals the dialog into document.body, outside the render container.
export const deleteDialog = page.getByRole("alertdialog", {
  name: "Delete this note?",
});

/** A repository that records each `list` that reaches it. */
export function recordingLists(inner: NotesRepository, lists: string[]) {
  return {
    ...inner,
    list: () => {
      lists.push("list");
      return inner.list();
    },
  } satisfies NotesRepository;
}

/** A repository whose saves wait in `held` until the test lets them through. */
export function holdingSaves(inner: NotesRepository) {
  const held: (() => void)[] = [];
  const repository: NotesRepository = {
    ...inner,
    save: (note) =>
      new Promise((resolve, reject) => {
        held.push(() => {
          inner.save(note).then(resolve, reject);
        });
      }),
  };
  const release = () => {
    for (const next of held.splice(0)) {
      next();
    }
  };
  return { repository, held, release };
}

/** A repository whose first `list` fails, as storage briefly unavailable. */
export function failingFirstList(inner: NotesRepository): NotesRepository {
  let lists = 0;
  return {
    ...inner,
    list: () => {
      lists += 1;
      return lists === 1
        ? Promise.reject(new Error("Storage is busy"))
        : inner.list();
    },
  };
}

/** Storage that cannot be read, as when the browser blocks it. */
export const brokenRepository: NotesRepository = {
  list: () => Promise.reject(new Error("Storage is blocked")),
  get: () => Promise.reject(new Error("Storage is blocked")),
  save: () => Promise.reject(new Error("Storage is blocked")),
  delete: () => Promise.reject(new Error("Storage is blocked")),
};

/** A repository that reads as usual but refuses every save, as when full. */
export function refusingSaves(inner: NotesRepository): NotesRepository {
  return {
    ...inner,
    save: () => Promise.reject(new Error("Storage is full")),
  };
}
