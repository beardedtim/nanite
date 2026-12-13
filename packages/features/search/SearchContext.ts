import type { SearchFilters, SearchState } from "@nanite/use-cases";
import { createContext, use } from "react";

/**
 * What the Search feature needs from its parent: one Search's state, and the
 * ability to search, filter, page and open Passages in it. Search does not
 * know which Search it is, or which screen it is on.
 */
export interface SearchContract {
  readonly state: SearchState;
  /**
   * Searches for `query`, trimmed and never blank. A new query clears the
   * Filters.
   */
  readonly search: (query: string) => void;
  /** Searches the same query again with `filters`. */
  readonly filter: (filters: SearchFilters) => void;
  /** Runs the last query and Filters again, after a failure. */
  readonly retry: () => void;
  /** Loads the next page of results. */
  readonly loadMore: () => void;
  /** Opens the Passage with this ID in the passage panel. */
  readonly open: (passageId: string) => void;
  /** Opens the same Passage again, after it failed to open. */
  readonly retryPassage: () => void;
  /** Closes the passage panel. */
  readonly close: () => void;
}

export const SearchContext = createContext<SearchContract | null>(null);

export function useSearch(): SearchContract {
  const value = use(SearchContext);
  if (value === null) {
    throw new Error("useSearch must be used inside a <SearchContext> provider");
  }
  return value;
}
