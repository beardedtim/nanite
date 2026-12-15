import { UiProvider } from "@nanite/components";
import type {
  Collection,
  CollectionSearch,
  FilterValue,
  SearchOptions,
} from "@nanite/use-cases";
import type { ReactNode } from "react";
import {
  type FilterPanelActions,
  FilterPanelActionsContext,
  FilterPanelContext,
  type FilterPanelContract,
} from "./FilterPanelContext";

// Test support, not exported from the package.

/** What a FilterPanel or FilterChips asked its parent to do, in order. */
type FilterCall =
  | readonly ["setFilter", string, string, FilterValue | null]
  | readonly ["clear"];

/** A page's options: traditions nested under their family, authors counted. */
const pageOptions: SearchOptions = {
  ccel: {
    tradition: [
      { value: "anglican", label: "Anglican", count: 2, parent: "protestant" },
      { value: "latin", label: "Latin", count: 5 },
      { value: "protestant", label: "Protestant", count: 3 },
      { value: "lutheran", label: "Lutheran", count: 1, parent: "protestant" },
    ],
    author: [{ value: "augustine", label: "Augustine of Hippo", count: 12 }],
  },
};

/** No Filters set on each of these Collections. */
function unfilteredOn(
  collections: readonly Collection[],
): readonly CollectionSearch[] {
  return collections.map(({ id }) => ({ collectionId: id, filters: {} }));
}

/** The Fathers: two choices, a range and a text Filter. */
export const writings: Collection = {
  id: "ccel",
  label: "Writings",
  description: "The Fathers.",
  filters: [
    {
      kind: "choice",
      key: "tradition",
      label: "Tradition",
      description: "Editorial sections are left out.",
    },
    { kind: "choice", key: "author", label: "Author" },
    { kind: "range", key: "year", label: "Year", min: 0, max: 2000, step: 1 },
    { kind: "text", key: "work", label: "Work", placeholder: "Confessions" },
  ],
};

/** The Bible: one choice with fixed options. */
export const bible: Collection = {
  id: "bible",
  label: "Bible",
  description: "Scripture.",
  filters: [
    {
      kind: "choice",
      key: "translation",
      label: "Translation",
      options: [
        { value: "kjv", label: "King James Version", count: null },
        { value: "niv", label: "New International Version", count: null },
      ],
    },
  ],
};

/** A Collection that offers no Filters. */
export const sefaria: Collection = {
  id: "sefaria",
  label: "Sefaria",
  description: "Jewish texts.",
  filters: [],
};

export interface FilterPanelSetup {
  readonly collections?: readonly Collection[];
  readonly filters?: readonly CollectionSearch[];
  readonly options?: SearchOptions | null;
}

/** `children` with their parent faked one level up; calls are recorded. */
export function withFilterPanel(
  children: ReactNode,
  setup: FilterPanelSetup = {},
) {
  const collections = setup.collections ?? [writings, bible, sefaria];
  const calls: FilterCall[] = [];
  const contract: FilterPanelContract = {
    collections,
    filters: setup.filters ?? unfilteredOn(collections),
    options: setup.options === undefined ? pageOptions : setup.options,
  };
  const actions: FilterPanelActions = {
    setFilter: (collectionId, key, value) => {
      calls.push(["setFilter", collectionId, key, value]);
    },
    clear: () => {
      calls.push(["clear"]);
    },
  };
  const element = (
    <UiProvider>
      <FilterPanelContext value={contract}>
        <FilterPanelActionsContext value={actions}>
          {children}
        </FilterPanelActionsContext>
      </FilterPanelContext>
    </UiProvider>
  );
  return { calls, element };
}

/** `children` with only the state half of their parent faked: no actions. */
export function withoutFilterPanelActions(children: ReactNode) {
  const collections = [writings, bible, sefaria];
  const contract: FilterPanelContract = {
    collections,
    filters: unfilteredOn(collections),
    options: pageOptions,
  };
  return (
    <UiProvider>
      <FilterPanelContext value={contract}>{children}</FilterPanelContext>
    </UiProvider>
  );
}
