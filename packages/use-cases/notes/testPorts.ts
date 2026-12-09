import type { Clock, IdGenerator } from "../system/ports";
import type { Note } from "./note";
import type { NotesRepository } from "./ports";

/**
 * In-memory ports for the notes use-case tests. Not exported from the
 * package: adapters ship their own fake that runs the shared repository suite.
 */

export const fixedNow = "2026-12-09T10:00:00.000Z";

export function fixedClock(now: string = fixedNow): Clock {
  return { now: () => now };
}

export function sequentialIds(prefix = "note"): IdGenerator {
  let count = 0;
  return {
    next: () => {
      count += 1;
      return `${prefix}-${count}`;
    },
  };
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

/** A clock whose time cannot be read. */
export const brokenClock: Clock = {
  now: () => {
    throw new Error("clock unavailable");
  },
};

/** An ID source that has run dry. */
export const brokenIds: IdGenerator = {
  next: () => {
    throw new Error("ids unavailable");
  },
};

/**
 * Records what reached storage. `failing: "everything"` makes every call
 * reject; `failing: "writes"` lets reads through and rejects saves and deletes.
 */
export function fakeNotesRepository(
  initial: readonly Note[] = [],
  options: { readonly failing?: "everything" | "writes" } = {},
) {
  const stored = new Map(initial.map((note) => [note.id, note]));
  const saved: Note[] = [];
  const deleted: string[] = [];

  function guard(access: "read" | "write"): Promise<void> {
    const fails =
      options.failing === "everything" ||
      (options.failing === "writes" && access === "write");
    return fails
      ? Promise.reject(new Error("storage unavailable"))
      : Promise.resolve();
  }

  const repository: NotesRepository = {
    list: async () => {
      await guard("read");
      return [...stored.values()];
    },
    get: async (id) => {
      await guard("read");
      return stored.get(id);
    },
    save: async (note) => {
      await guard("write");
      saved.push(note);
      stored.set(note.id, note);
    },
    delete: async (id) => {
      await guard("write");
      deleted.push(id);
      stored.delete(id);
    },
  };

  return { repository, saved, deleted, stored };
}

/** Runs a use-case to the end, collecting what it yields and returns. */
export async function drain<Event, Result>(
  generator: AsyncGenerator<Event, Result>,
  events: Event[] = [],
): Promise<{ events: Event[]; result: Result }> {
  const step = await generator.next();
  if (step.done === true) {
    return { events, result: step.value };
  }
  events.push(step.value);
  return drain(generator, events);
}
