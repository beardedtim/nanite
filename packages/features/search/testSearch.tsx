import { UiProvider } from "@nanite/components";
import type {
  FacetOption,
  Passage,
  PassageSummary,
  SearchFacets,
  SearchFilters,
  SearchResults,
  SearchState,
} from "@nanite/use-cases";
import { render } from "vitest-browser-react";
import { Search, type SearchProps } from "./Search";
import { type SearchContract, SearchContext } from "./SearchContext";

// Test support, not exported from the package.

const second: PassageSummary = {
  id: "p2",
  title: "On Grace and Free Will",
  author: "Augustine of Hippo",
  work: "On Grace and Free Will",
  era: "Nicene",
  traditions: ["Latin"],
  summary: "Grace and the will together.",
};

/** A Facet option whose value is its label, uncounted unless `count` is given. */
function option(value: string, count: number | null = null): FacetOption {
  return { value, label: value, count };
}

/** What the feature asked its parent to do, in order. */
export type SearchCall =
  | readonly ["search", string]
  | readonly ["filter", SearchFilters]
  | readonly ["retry"]
  | readonly ["loadMore"]
  | readonly ["open", string]
  | readonly ["retryPassage"]
  | readonly ["close"];

export const facets: SearchFacets = {
  types: [
    { value: "writings", label: "Writings", count: null },
    { value: "bible", label: "Bible", count: null },
  ],
  authors: [option("John Cassian", 1), option("Augustine of Hippo", 1)],
  eras: [option("Nicene")],
  traditions: [option("Desert"), option("Latin")],
};

/** No Filter set. */
export const anyFilters: SearchFilters = {
  type: null,
  author: null,
  era: null,
  tradition: null,
};

export const passage: Passage = {
  id: "p1",
  title: "On Unceasing Prayer",
  author: "John Cassian",
  work: "Conferences",
  era: "Nicene",
  traditions: ["Desert"],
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
    facets,
    next: null,
    more: { state: "idle" },
    ...overrides,
  };
}

/** A Search for `prayer` with its results loaded, nothing open. */
export function searchState(overrides: Partial<SearchState> = {}): SearchState {
  return {
    query: "prayer",
    filters: anyFilters,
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
) {
  return (
    <UiProvider>
      <SearchContext value={recordingContract(calls, state)}>
        <Search {...props} />
      </SearchContext>
    </UiProvider>
  );
}

/** Renders Search under a fake parent, with the parts tests reach for. */
export async function renderSearch(
  state: SearchState = searchState(),
  props?: SearchProps,
) {
  const calls: SearchCall[] = [];
  const screen = await render(searchWith(calls, state, props));
  return {
    calls,
    screen,
    box: screen.getByRole("textbox", { name: "Search the Fathers" }),
    searchButton: screen.getByRole("button", { name: "Search" }),
    result: screen.getByRole("button", { name: passage.title }),
    panel: screen.getByRole("region", { name: passage.title }),
  };
}

/**
 * A fake parent's contract holding `state`. It records what Search asks it
 * to do into `calls`; `changes` lets a test make a call change the state.
 */
export function recordingContract(
  calls: SearchCall[],
  state: SearchState,
  changes: Partial<Pick<SearchContract, "open" | "close">> = {},
): SearchContract {
  return {
    state,
    search: (query) => {
      calls.push(["search", query]);
    },
    filter: (filters) => {
      calls.push(["filter", filters]);
    },
    retry: () => {
      calls.push(["retry"]);
    },
    loadMore: () => {
      calls.push(["loadMore"]);
    },
    open: (passageId) => {
      calls.push(["open", passageId]);
      changes.open?.(passageId);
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
