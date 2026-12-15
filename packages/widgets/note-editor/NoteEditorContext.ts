import type { Note } from "@nanite/use-cases";
import { createContext, use } from "react";

/** The draft being edited: the parts of a note the user can see and change. */
export type NoteDraft = Pick<Note, "id" | "title" | "body">;

/** The fields one edit changes. */
export type NoteDraftPatch = Partial<Pick<Note, "title" | "body">>;

/**
 * Where this draft stands. Narrower than the domain's `NotesStatus`: the
 * parent knows about unsaved edits still waiting to be saved, which the
 * domain does not, and "loading" means nothing once a note is open.
 *
 * - `"saving"`: some edits are not stored yet, including edits still waiting
 *   to be saved (for example, in a debounce). Report these as "saving".
 * - `"saved"`: the draft as shown is stored. Only then does "Saved" show.
 * - `"error"`: the last save failed, so the draft is not stored.
 */
export type NoteEditorStatus = "saved" | "saving" | "error";

/** What the NoteEditor widget reads from its parent. */
export interface NoteEditorContract {
  readonly note: NoteDraft;
  readonly status: NoteEditorStatus;
}

/** What the NoteEditor widget asks its parent to do. */
export interface NoteEditorActions {
  readonly change: (patch: NoteDraftPatch) => void;
  readonly remove: () => void;
}

export const NoteEditorContext = createContext<NoteEditorContract | null>(null);
export const NoteEditorActionsContext = createContext<NoteEditorActions | null>(
  null,
);

export function useNoteEditor(): NoteEditorContract {
  const value = use(NoteEditorContext);
  if (value === null) {
    throw new Error(
      "useNoteEditor must be used inside a <NoteEditorContext> provider",
    );
  }
  return value;
}

export function useNoteEditorActions(): NoteEditorActions {
  const value = use(NoteEditorActionsContext);
  if (value === null) {
    throw new Error(
      "useNoteEditorActions must be used inside a <NoteEditorActionsContext> provider",
    );
  }
  return value;
}
