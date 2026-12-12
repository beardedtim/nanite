import { err, type Result } from "@nanite/lib";
import type {
  Note,
  NotesRepository,
  NotesStorageError,
} from "@nanite/use-cases";
import { page } from "vitest/browser";

// Test support for the notes journeys, not a test file.

function blocked(): Promise<Result<never, NotesStorageError>> {
  return Promise.resolve(
    err({ kind: "unavailable", detail: "Storage is blocked" }),
  );
}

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
        ? Promise.resolve(
            err({ kind: "unavailable", detail: "Storage is busy" }),
          )
        : inner.list();
    },
  };
}

/** Storage that cannot be read, as when the browser blocks it. */
export const brokenRepository: NotesRepository = {
  list: blocked,
  get: blocked,
  save: blocked,
  delete: blocked,
};

/** A repository that reads as usual but refuses every save, as when full. */
export function refusingSaves(inner: NotesRepository): NotesRepository {
  return {
    ...inner,
    save: () =>
      Promise.resolve(err({ kind: "unavailable", detail: "Storage is full" })),
  };
}

/**
 * What a repository call gave back, for a test reading storage directly. An
 * `err` fails the test, so a check on the value cannot pass on a failure.
 */
export function okValue<T>(result: Result<T, NotesStorageError>): T {
  if (!result.ok) {
    throw new Error(
      `the notes repository failed: ${JSON.stringify(result.error)}`,
    );
  }
  return result.value;
}
