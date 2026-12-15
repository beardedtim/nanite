import type {
  Collection,
  CollectionSearch,
  FilterValue,
  PassageRef,
  SearchState,
} from "@nanite/use-cases";
import { createContext, use } from "react";

/**
 * What the Search feature reads from its parent: one Search's state and the
 * Collections it can cover. Search does not know which Search it is, or
 * which screen it is on.
 */
export interface SearchContract {
  readonly state: SearchState;
  /** Every Collection the User can search, in order; empty when search is unavailable. */
  readonly collections: readonly Collection[];
  /**
   * The Collections the next search covers, each with its Filters: those
   * last searched, or every Collection before the first search.
   */
  readonly chosen: readonly CollectionSearch[];
}

/**
 * What the Search feature asks its parent to do: search, choose Collections,
 * filter, page and open Passages in its Search.
 */
export interface SearchActions {
  /**
   * Searches the chosen Collections for `query`, trimmed and never blank. A
   * new query clears the Filters and keeps the Collections.
   */
  readonly search: (query: string) => void;
  /** Adds a Collection, unfiltered, and searches again when there is a query. */
  readonly add: (collectionId: string) => void;
  /**
   * Removes a Collection with its Filters, and searches again when there is a
   * query. The last one chosen is never removed.
   */
  readonly remove: (collectionId: string) => void;
  /** Sets one Filter, or clears it with `null`, and searches the same query again. */
  readonly setFilter: (
    collectionId: string,
    key: string,
    value: FilterValue | null,
  ) => void;
  /** Clears every Filter and searches the same query again. */
  readonly clearFilters: () => void;
  /** Runs the last query, Collections and Filters again, after a failure. */
  readonly retry: () => void;
  /** Loads the next page of results. */
  readonly loadMore: () => void;
  /** Opens this Passage in the passage panel. */
  readonly open: (ref: PassageRef) => void;
  /** Opens the same Passage again, after it failed to open. */
  readonly retryPassage: () => void;
  /** Closes the passage panel. */
  readonly close: () => void;
}

export const SearchContext = createContext<SearchContract | null>(null);

export const SearchActionsContext = createContext<SearchActions | null>(null);

export function useSearch(): SearchContract {
  const value = use(SearchContext);
  if (value === null) {
    throw new Error("useSearch must be used inside a <SearchContext> provider");
  }
  return value;
}

export function useSearchActions(): SearchActions {
  const value = use(SearchActionsContext);
  if (value === null) {
    throw new Error(
      "useSearchActions must be used inside a <SearchActionsContext> provider",
    );
  }
  return value;
}
