import type {
  Collection,
  CollectionSearch,
  FilterValue,
  SearchOptions,
} from "@nanite/use-cases";
import { createContext, use } from "react";

/** What the FilterPanel and FilterChips widgets read from their parent. */
export interface FilterPanelContract {
  /** The Collections the Search covers, in order, with the Filters each offers. */
  readonly collections: readonly Collection[];
  /** The Filters the results were last searched with, per Collection. */
  readonly filters: readonly CollectionSearch[];
  /**
   * The values each choice Filter can take on the last page loaded, or `null`
   * before the first. A choice with no entry falls back to its fixed options.
   */
  readonly options: SearchOptions | null;
}

/** What the FilterPanel and FilterChips widgets ask their parent to do. */
export interface FilterPanelActions {
  /** Searches again with one Filter set, or cleared with `null`. */
  readonly setFilter: (
    collectionId: string,
    key: string,
    value: FilterValue | null,
  ) => void;
  /** Searches again with every Filter cleared. */
  readonly clear: () => void;
}

export const FilterPanelContext = createContext<FilterPanelContract | null>(
  null,
);

export const FilterPanelActionsContext =
  createContext<FilterPanelActions | null>(null);

export function useFilterPanel(): FilterPanelContract {
  const value = use(FilterPanelContext);
  if (value === null) {
    throw new Error(
      "useFilterPanel must be used inside a <FilterPanelContext> provider",
    );
  }
  return value;
}

export function useFilterPanelActions(): FilterPanelActions {
  const value = use(FilterPanelActionsContext);
  if (value === null) {
    throw new Error(
      "useFilterPanelActions must be used inside a <FilterPanelActionsContext> provider",
    );
  }
  return value;
}
