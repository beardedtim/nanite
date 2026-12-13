import { createContext, use } from "react";
import type { SearchesStore } from "./useSearchesState";

/**
 * App-private: how screens below `SearchesStateProvider` reach the Searches.
 * Features never see it; screens turn it into their contracts.
 */
export const SearchesStoreContext = createContext<SearchesStore | null>(null);

export function useSearchesStore(): SearchesStore {
  const value = use(SearchesStoreContext);
  if (value === null) {
    throw new Error(
      "useSearchesStore must be used inside a <SearchesStateProvider>",
    );
  }
  return value;
}
