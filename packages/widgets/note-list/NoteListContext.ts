import { createContext, use } from "react";

/** One row of the list: only what the list shows and selects by. */
export interface NoteListItem {
  readonly id: string;
  /**
   * The display title, shown as is. The parent must supply it ready to show,
   * including "Untitled" for a blank title.
   */
  readonly title: string;
}

/** What the NoteList widget reads from its parent. */
export interface NoteListContract {
  readonly notes: readonly NoteListItem[];
  readonly selectedId: string | null;
}

/** What the NoteList widget asks its parent to do. */
export interface NoteListActions {
  readonly select: (id: string) => void;
  readonly create: () => void;
}

export const NoteListContext = createContext<NoteListContract | null>(null);
export const NoteListActionsContext = createContext<NoteListActions | null>(
  null,
);

export function useNoteList(): NoteListContract {
  const value = use(NoteListContext);
  if (value === null) {
    throw new Error(
      "useNoteList must be used inside a <NoteListContext> provider",
    );
  }
  return value;
}

export function useNoteListActions(): NoteListActions {
  const value = use(NoteListActionsContext);
  if (value === null) {
    throw new Error(
      "useNoteListActions must be used inside a <NoteListActionsContext> provider",
    );
  }
  return value;
}
