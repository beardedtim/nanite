import { createContext, use } from "react";
import type { NotesStore } from "./useNotesState";

/**
 * App-private: how screens below `NotesStateProvider` reach the notes store.
 * Features never see it; screens turn it into their contracts.
 */
export const NotesStoreContext = createContext<NotesStore | null>(null);

export function useNotesStore(): NotesStore {
  const value = use(NotesStoreContext);
  if (value === null) {
    throw new Error("useNotesStore must be used inside a <NotesStateProvider>");
  }
  return value;
}
