import { createContext, use } from "react";

/** What the SearchBox widget needs from its parent. */
export interface SearchBoxContract {
  /**
   * The query last searched for, `""` before any. The box starts from it,
   * and takes it up again whenever it changes, as on a new Launch.
   */
  readonly query: string;
  /** Searches for `query`. Never called with blank text; called trimmed. */
  readonly search: (query: string) => void;
}

export const SearchBoxContext = createContext<SearchBoxContract | null>(null);

export function useSearchBox(): SearchBoxContract {
  const value = use(SearchBoxContext);
  if (value === null) {
    throw new Error(
      "useSearchBox must be used inside a <SearchBoxContext> provider",
    );
  }
  return value;
}
