import type { Note } from "@nanite/use-cases";
import { createContext, use } from "react";

/** One entry of the notes list. */
export interface NotesListEntry {
  readonly id: string;
  /**
   * The display title, shown as is. The parent must supply it ready to show,
   * including "Untitled" for a blank title.
   */
  readonly title: string;
}

/** The parts of a note that the user edits. */
export type NoteChanges = Pick<Note, "title" | "body">;

/** What the Notes feature reads from its parent. */
export interface NotesContract {
  readonly notes: readonly NotesListEntry[];
  /** The note the user asked for (from the URL, say), or `null` for none. */
  readonly selectedId: string | null;
  /** The stored note for `selectedId`, if there is one. */
  readonly selectedNote: Note | undefined;
  /** True once the notes have been loaded at least once. */
  readonly ready: boolean;
  /** A message for the user after a failure, shown as an alert. */
  readonly error: string | null;
}

/** What the Notes feature asks its parent to do. */
export interface NotesActions {
  readonly open: (id: string) => void;
  readonly create: () => void;
  /**
   * Stores the note's title and body. Resolves `true` once the store has
   * them and `false` if it failed; it never rejects (a rejection is treated
   * as `false`). The feature sends at most one save per note at a time, but
   * saves for different notes may overlap, and a `remove` may follow a save
   * for the same note that is still in flight. Run saves and removes one at
   * a time, in the order they were called (a queue), so the store stays
   * consistent: the save lands, then the delete.
   */
  readonly save: (id: string, changes: NoteChanges) => Promise<boolean>;
  /**
   * Deletes the note. Resolves `true` once it is gone and `false` if it
   * failed; it never rejects (a rejection is treated as `false`). It may be
   * called while a save for the same note is still in flight: queue it with
   * the saves, in call order, as `save` describes.
   */
  readonly remove: (id: string) => Promise<boolean>;
}

export const NotesContext = createContext<NotesContract | null>(null);
export const NotesActionsContext = createContext<NotesActions | null>(null);

export function useNotes(): NotesContract {
  const value = use(NotesContext);
  if (value === null) {
    throw new Error("useNotes must be used inside a <NotesContext> provider");
  }
  return value;
}

export function useNotesActions(): NotesActions {
  const value = use(NotesActionsContext);
  if (value === null) {
    throw new Error(
      "useNotesActions must be used inside a <NotesActionsContext> provider",
    );
  }
  return value;
}
