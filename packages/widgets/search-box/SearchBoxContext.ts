import { createContext, use } from "react";

/** What the SearchBox widget reads from its parent. */
export interface SearchBoxContract {
  /**
   * The query last searched for, `""` before any. The box starts from it,
   * and takes it up again whenever it changes, as on a new Launch.
   */
  readonly query: string;
}

/** What the SearchBox widget asks its parent to do. */
export interface SearchBoxActions {
  /** Searches for `query`. Never called with blank text; called trimmed. */
  readonly search: (query: string) => void;
}

export const SearchBoxContext = createContext<SearchBoxContract | null>(null);

export const SearchBoxActionsContext = createContext<SearchBoxActions | null>(
  null,
);

export function useSearchBox(): SearchBoxContract {
  const value = use(SearchBoxContext);
  if (value === null) {
    throw new Error(
      "useSearchBox must be used inside a <SearchBoxContext> provider",
    );
  }
  return value;
}

export function useSearchBoxActions(): SearchBoxActions {
  const value = use(SearchBoxActionsContext);
  if (value === null) {
    throw new Error(
      "useSearchBoxActions must be used inside a <SearchBoxActionsContext> provider",
    );
  }
  return value;
}
