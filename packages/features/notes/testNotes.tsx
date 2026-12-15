import { UiProvider } from "@nanite/components";
import type { Note } from "@nanite/use-cases";
import { Notes } from "./Notes";
import {
  type NoteChanges,
  type NotesActions,
  NotesActionsContext,
  NotesContext,
  type NotesContract,
} from "./NotesContext";

// Test support, not exported from the package.

function answer(parent: FakeParent, answers: Answer[]): Promise<boolean> {
  const next = answers.shift() ?? true;
  if (next === "hold") {
    return new Promise((resolve) => {
      parent.held.push(resolve);
    });
  }
  if (next === "reject") {
    return Promise.reject(new Error("The parent broke its promise"));
  }
  return Promise.resolve(next);
}

const plans: Note = {
  id: "n2",
  title: "Plans",
  body: "",
  createdAt: "2026-12-02T09:00:00.000Z",
  updatedAt: "2026-12-02T09:00:00.000Z",
};

/** What the feature asked its parent to do, in order. */
export type NotesCall =
  | readonly ["open", string]
  | readonly ["create"]
  | readonly ["save", string, NoteChanges]
  | readonly ["remove", string];

export const groceries: Note = {
  id: "n1",
  title: "",
  body: "",
  createdAt: "2026-12-01T09:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
};

/**
 * How the parent answers a `save` or `remove`: `true` or `false` at once,
 * `"reject"` to break its promise, or `"hold"` to leave it in flight until
 * the test settles it.
 */
export type Answer = boolean | "reject" | "hold";

/**
 * Autosave delays for `fakeParent`. `atOnce` saves each edit as soon as it is
 * made. `never` keeps an edit waiting until the user leaves the note or the
 * page (the longest delay `setTimeout` takes), so a test can act while it
 * waits. Leave the delay out to test the feature's own default.
 */
export const autosave = { atOnce: 0, never: 2_147_483_647 } as const;

/**
 * A feature's contract is its whole world, so a fake parent is the right
 * seam here. It records what the feature asks it to do, in `calls`.
 */
export interface FakeParent {
  readonly calls: NotesCall[];
  /** Answers for the next saves and removes, in order; then they succeed. */
  readonly answers: { readonly save: Answer[]; readonly remove: Answer[] };
  /** Settles calls held in flight, oldest first. */
  readonly held: ((succeeded: boolean) => void)[];
  /** Notes with a save in flight. */
  readonly saving: Set<string>;
  /** Notes that got a save while another save for them was in flight. */
  readonly overlaps: string[];
  /** The autosave delay the parent gives the feature; see `autosave`. */
  readonly autosaveDelayMs: number | undefined;
}

export function fakeParent({
  save = [],
  remove = [],
  autosaveDelayMs,
}: {
  save?: Answer[];
  remove?: Answer[];
  autosaveDelayMs?: number;
} = {}): FakeParent {
  return {
    calls: [],
    answers: { save, remove },
    held: [],
    saving: new Set(),
    overlaps: [],
    autosaveDelayMs,
  };
}

/** Settles the oldest call held in flight. */
export function settle(parent: FakeParent, succeeded: boolean): void {
  const next = parent.held.shift();
  if (next === undefined) {
    throw new Error("No call is in flight");
  }
  next(succeeded);
}

/** The parent's view before a test adjusts it: `groceries` open, notes loaded. */
export const notesState: NotesContract = {
  notes: [
    { id: "n1", title: "Untitled" },
    { id: "n2", title: "Plans" },
  ],
  selectedId: "n1",
  selectedNote: groceries,
  ready: true,
  error: null,
};

/** Actions that record each call into the parent and answer as it says. */
export function fakeActions(parent: FakeParent): NotesActions {
  const { calls, saving } = parent;
  return {
    open: (id) => {
      calls.push(["open", id]);
    },
    create: () => {
      calls.push(["create"]);
    },
    save: (id, changes) => {
      calls.push(["save", id, changes]);
      if (saving.has(id)) {
        parent.overlaps.push(id);
      }
      saving.add(id);
      // Runs before the feature hears back, so its next save is no overlap.
      return answer(parent, parent.answers.save).finally(() => {
        saving.delete(id);
      });
    },
    remove: (id) => {
      calls.push(["remove", id]);
      return answer(parent, parent.answers.remove);
    },
  };
}

/** The feature under a fake parent, whose state `overrides` can adjust. */
export function notesWith(
  parent: FakeParent,
  overrides: Partial<NotesContract> = {},
) {
  return (
    <UiProvider>
      <NotesContext value={{ ...notesState, ...overrides }}>
        <NotesActionsContext value={fakeActions(parent)}>
          <Notes autosaveDelayMs={parent.autosaveDelayMs} />
        </NotesActionsContext>
      </NotesContext>
    </UiProvider>
  );
}

/** The parent's view after it has opened `plans`. */
export const plansOpen = { selectedId: "n2", selectedNote: plans };
