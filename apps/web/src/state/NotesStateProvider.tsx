import type { ReactNode } from "react";
import { NotesStoreContext } from "./notesStoreContext";
import { type NotesAdapters, useNotesState } from "./useNotesState";

interface NotesStateProviderProps {
  readonly adapters: NotesAdapters;
  readonly children: ReactNode;
}

/**
 * Holds the notes for the whole app. It sits above the routes, so the notes
 * load once and stay loaded while the user moves between screens.
 */
export function NotesStateProvider({
  adapters,
  children,
}: NotesStateProviderProps) {
  const store = useNotesState(adapters);
  return <NotesStoreContext value={store}>{children}</NotesStoreContext>;
}
