import type { SearchFacets, SearchFilters } from "@nanite/use-cases";
import { createContext, use } from "react";

/** What the FilterPicker widget needs from its parent. */
export interface FilterPickerContract {
  /** The Filters the results were last searched with. */
  readonly filters: SearchFilters;
  /**
   * The values each Filter can take, in the order to list them. A Filter with
   * none, and no value chosen, is not offered.
   */
  readonly facets: SearchFacets;
  /** Searches again with `filters`, as soon as the User picks one. */
  readonly filter: (filters: SearchFilters) => void;
}

export const FilterPickerContext = createContext<FilterPickerContract | null>(
  null,
);

export function useFilterPicker(): FilterPickerContract {
  const value = use(FilterPickerContext);
  if (value === null) {
    throw new Error(
      "useFilterPicker must be used inside a <FilterPickerContext> provider",
    );
  }
  return value;
}
