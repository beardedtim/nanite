import type { ReactNode } from "react";
import { SearchesStoreContext } from "./searchesStoreContext";
import { type SearchesAdapters, useSearchesState } from "./useSearchesState";

interface SearchesStateProviderProps {
  readonly adapters: SearchesAdapters;
  readonly children: ReactNode;
}

/**
 * Holds every Search for the whole app. It sits above the routes, so a
 * Search, its results and its open Passage outlive any one screen. They live
 * in memory only: a reload starts fresh.
 */
export function SearchesStateProvider({
  adapters,
  children,
}: SearchesStateProviderProps) {
  const store = useSearchesState(adapters);
  return <SearchesStoreContext value={store}>{children}</SearchesStoreContext>;
}
