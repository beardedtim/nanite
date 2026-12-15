import { UiProvider } from "@nanite/components";
import type {
  Collection,
  CollectionSearch,
  FacetOption,
  FilterValue,
  Passage,
  PassageRef,
  PassageSummary,
  SearchOptions,
  SearchResults,
  SearchState,
} from "@nanite/use-cases";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Search, type SearchProps } from "./Search";
import {
  type SearchActions,
  SearchActionsContext,
  SearchContext,
  type SearchContract,
} from "./SearchContext";

// Test support, not exported from the package.

/** The Fathers, with three choice Filters. */
const writings: Collection = {
  id: "ccel",
  label: "Writings",
  description: "The Fathers.",
  filters: [
    { kind: "choice", key: "author", label: "Author" },
    { kind: "choice", key: "era", label: "Era" },
    { kind: "choice", key: "tradition", label: "Tradition" },
  ],
};

/** The Bible, with no Filters. */
const bible: Collection = {
  id: "bible",
  label: "Bible",
  description: "Scripture.",
  filters: [],
};

/** Every Collection the fake parent offers. */
const collections: readonly Collection[] = [writings, bible];

/** Both Collections, unfiltered. */
const both: readonly CollectionSearch[] = [
  { collectionId: "ccel", filters: {} },
  { collectionId: "bible", filters: {} },
];

/** The Filters drawer; Chakra portals it into document.body. */
const filtersDrawer = page.getByRole("dialog", { name: "Filters" });

/** A Facet option whose value is its label, uncounted unless `count` is given. */
function option(value: string, count: number | null = null): FacetOption {
  return { value, label: value, count };
}

const second: PassageSummary = {
  ref: { collectionId: "ccel", id: "p2" },
  title: "On Grace and Free Will",
  details: [
    { label: "By", value: "Augustine of Hippo" },
    { label: "Era", value: "Nicene" },
  ],
  summary: "Grace and the will together.",
};

/** A reference to a Passage in the Writings. */
export function inWritings(id: string): PassageRef {
  return { collectionId: "ccel", id };
}

/** What the feature asked its parent to do, in order. */
export type SearchCall =
  | readonly ["search", string]
  | readonly ["add", string]
  | readonly ["remove", string]
  | readonly ["setFilter", string, string, FilterValue | null]
  | readonly ["clearFilters"]
  | readonly ["retry"]
  | readonly ["loadMore"]
  | readonly ["open", PassageRef]
  | readonly ["retryPassage"]
  | readonly ["close"];

export const options: SearchOptions = {
  ccel: {
    author: [option("John Cassian", 1), option("Augustine of Hippo", 1)],
    era: [option("Nicene")],
    tradition: [option("Desert"), option("Latin")],
  },
};

export const passage: Passage = {
  ref: inWritings("p1"),
  title: "On Unceasing Prayer",
  details: [
    { label: "By", value: "John Cassian" },
    { label: "Work", value: "Conferences" },
  ],
  summary: "Prayer without ceasing.",
  text: "The mind should *cling* to this formula.",
  source: "NPNF2 vol. 11, tr. Edgar C. S. Gibson",
};

/** Loaded results with two Passages and no more pages. */
export function loaded(
  overrides: Partial<Extract<SearchResults, { state: "loaded" }>> = {},
): SearchResults {
  return {
    state: "loaded",
    passages: [passage, second],
    total: 2,
    options,
    next: null,
    more: { state: "idle" },
    ...overrides,
  };
}

/** A Search for `prayer` with its results loaded, nothing open. */
export function searchState(overrides: Partial<SearchState> = {}): SearchState {
  return {
    query: "prayer",
    collections: both,
    results: loaded(),
    passage: { state: "closed" },
    requests: { search: null, more: null, passage: null },
    ...overrides,
  };
}

/**
 * Search under a fake parent holding `state`. It records what Search asks it
 * to do into `calls`, and changes nothing.
 */
export function searchWith(
  calls: SearchCall[],
  state: SearchState,
  props: SearchProps = { placement: "beside", headingLevel: 2 },
  offered: readonly Collection[] = collections,
) {
  return (
    <UiProvider>
      <SearchContext value={fakeContract(state, offered)}>
        <SearchActionsContext value={recordingActions(calls)}>
          <Search {...props} />
        </SearchActionsContext>
      </SearchContext>
    </UiProvider>
  );
}

/** Renders Search under a fake parent, with the parts tests reach for. */
export async function renderSearch(
  state: SearchState = searchState(),
  props?: SearchProps,
  offered?: readonly Collection[],
) {
  const calls: SearchCall[] = [];
  const screen = await render(searchWith(calls, state, props, offered));
  return {
    calls,
    screen,
    box: screen.getByRole("textbox", { name: "Search passages" }),
    searchButton: screen.getByRole("button", { name: "Search" }),
    result: screen.getByRole("button", { name: passage.title }),
    panel: screen.getByRole("region", { name: passage.title }),
  };
}

/**
 * A fake parent's contract holding `state`, offering `offered`. The chosen
 * Collections are the state's, or every one offered before any search.
 */
export function fakeContract(
  state: SearchState,
  offered: readonly Collection[] = collections,
): SearchContract {
  return {
    state,
    collections: offered,
    chosen:
      state.collections.length > 0
        ? state.collections
        : offered.map(({ id }) => ({ collectionId: id, filters: {} })),
  };
}

/**
 * A fake parent's actions. They record what Search asks it to do into
 * `calls`; `changes` lets a test make a call change the state.
 */
export function recordingActions(
  calls: SearchCall[],
  changes: Partial<Pick<SearchActions, "open" | "close">> = {},
): SearchActions {
  return {
    search: (query) => {
      calls.push(["search", query]);
    },
    add: (collectionId) => {
      calls.push(["add", collectionId]);
    },
    remove: (collectionId) => {
      calls.push(["remove", collectionId]);
    },
    setFilter: (collectionId, key, value) => {
      calls.push(["setFilter", collectionId, key, value]);
    },
    clearFilters: () => {
      calls.push(["clearFilters"]);
    },
    retry: () => {
      calls.push(["retry"]);
    },
    loadMore: () => {
      calls.push(["loadMore"]);
    },
    open: (ref) => {
      calls.push(["open", ref]);
      changes.open?.(ref);
    },
    retryPassage: () => {
      calls.push(["retryPassage"]);
    },
    close: () => {
      calls.push(["close"]);
      changes.close?.();
    },
  };
}

/** The Filters button's accessible name, with or without a count. */
export const filtersButton = /^Filters/u;

/** Opens the Filters drawer from `screen` and picks `choice` in the Filter `name`. */
export async function chooseFilter(
  screen: Awaited<ReturnType<typeof render>>,
  name: string,
  choice: string,
) {
  await screen.getByRole("button", { name: filtersButton }).click();
  await filtersDrawer.getByRole("combobox", { name }).selectOptions(choice);
}

export { bible, writings };
