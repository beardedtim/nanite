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

/** What the NoteList widget needs from its parent. */
export interface NoteListContract {
  readonly notes: readonly NoteListItem[];
  readonly selectedId: string | null;
  readonly select: (id: string) => void;
  readonly create: () => void;
}

export const NoteListContext = createContext<NoteListContract | null>(null);

export function useNoteList(): NoteListContract {
  const value = use(NoteListContext);
  if (value === null) {
    throw new Error(
      "useNoteList must be used inside a <NoteListContext> provider",
    );
  }
  return value;
}
