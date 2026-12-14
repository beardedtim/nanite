import type { SearchEvent } from "./events";
import type {
  CollectionSearch,
  Passage,
  PassageRef,
  PassageSummary,
  SearchOptions,
} from "./search";

/** A Search not seen yet. */
const idleSearch: SearchState = {
  query: "",
  collections: [],
  results: { state: "idle" },
  passage: { state: "closed" },
  requests: { search: null, more: null, passage: null },
};

/** The options the Filters show while results are not loaded. */
function keptOptions(results: SearchResults): SearchOptions | null {
  return results.state === "idle" ? null : results.options;
}

/**
 * Applies `change` to the Search the event names. Leaves state alone (the
 * same object) when `change` returns `undefined`.
 */
function changing(
  state: SearchesState,
  searchId: string,
  change: (search: SearchState) => SearchState | undefined,
): SearchesState {
  const changed = change(searchIn(state, searchId));
  return changed === undefined ? state : new Map(state).set(searchId, changed);
}

/**
 * Applies `change` only when `requestId` is the latest of its `kind`, and the
 * Search is in the state that request left it in.
 */
function settling(
  kind: keyof SearchRequests,
  requestId: string,
  change: (search: SearchState) => SearchState | undefined,
) {
  return (search: SearchState): SearchState | undefined =>
    search.requests[kind] === requestId ? change(search) : undefined;
}

/** Applies `change` to loaded results that are loading more. */
function loadingMore(
  change: (
    results: Extract<SearchResults, { state: "loaded" }>,
  ) => SearchResults,
) {
  return (search: SearchState): SearchState | undefined =>
    search.results.state === "loaded" && search.results.more.state === "loading"
      ? { ...search, results: change(search.results) }
      : undefined;
}

/** Applies `change` to a Passage that is opening. */
function opening(passage: PassageState) {
  return (search: SearchState): SearchState | undefined =>
    search.passage.state === "loading" ? { ...search, passage } : undefined;
}

/** Loading more Passages onto results already loaded. */
export type MoreState =
  | { readonly state: "idle" }
  | { readonly state: "loading" }
  | { readonly state: "failed"; readonly message: string };

/**
 * A Search's results. `loading` and `failed` keep the options of the last
 * page loaded (`null` before any), so the Filters stay on screen while a new
 * search loads or after it fails.
 */
export type SearchResults =
  | { readonly state: "idle" }
  | { readonly state: "loading"; readonly options: SearchOptions | null }
  | {
      readonly state: "loaded";
      /** Every page loaded so far, in order. */
      readonly passages: readonly PassageSummary[];
      readonly total: number;
      readonly options: SearchOptions;
      /** The cursor Load more passes on, or `null` when there are no more. */
      readonly next: string | null;
      readonly more: MoreState;
    }
  | {
      readonly state: "failed";
      readonly message: string;
      readonly options: SearchOptions | null;
    };

/**
 * The Passage a Search has open. Every state but `closed` names the Passage,
 * so it can be opened again.
 */
export type PassageState =
  | { readonly state: "closed" }
  | { readonly state: "loading"; readonly ref: PassageRef }
  | { readonly state: "open"; readonly passage: Passage }
  | { readonly state: "missing"; readonly ref: PassageRef }
  | {
      readonly state: "failed";
      readonly ref: PassageRef;
      readonly message: string;
    };

/**
 * The latest request of each kind a Search started, or `null` before its
 * first. Only the latest request's outcome is applied.
 */
export interface SearchRequests {
  readonly search: string | null;
  readonly more: string | null;
  readonly passage: string | null;
}

/** One Search. */
export interface SearchState {
  /** The query last searched for; `""` before any. */
  readonly query: string;
  /** The Collections, each with its Filters, last searched; none before any. */
  readonly collections: readonly CollectionSearch[];
  readonly results: SearchResults;
  readonly passage: PassageState;
  readonly requests: SearchRequests;
}

/** Every Search the app holds, by the `searchId` it chose. */
export type SearchesState = ReadonlyMap<string, SearchState>;

export const initialSearchesState: SearchesState = new Map();

/** The Search with this ID; one not seen yet is idle, with nothing open. */
export function searchIn(state: SearchesState, id: string): SearchState {
  return state.get(id) ?? idleSearch;
}

/**
 * Gives each Search event its meaning. Pure. A Search it has not seen starts
 * idle. Each request's outcome is applied only while it is the Search's
 * latest of its kind, so a newer search, Load more or open always wins:
 *
 * - An outcome is also applied only to the state its request left: a Load
 *   more's page only while more is loading, so none lands on the results of
 *   a newer search; an open's outcome only while a Passage is opening, so
 *   none reopens a Passage the User has closed.
 * - `searchStarted` records the query and the Collections with their Filters.
 * - A new search leaves the open Passage alone.
 * - Closing a Passage that is already closed, or one of a Search it has not
 *   seen, leaves state alone.
 * - `searchForgotten` drops the Search, so it is idle again; forgetting one
 *   it does not hold leaves state alone.
 */
export function searchesReducer(
  state: SearchesState,
  event: SearchEvent,
): SearchesState {
  switch (event.type) {
    case "searchStarted":
      return changing(state, event.searchId, (search) => ({
        ...search,
        query: event.query,
        collections: event.collections,
        results: { state: "loading", options: keptOptions(search.results) },
        requests: { ...search.requests, search: event.requestId },
      }));
    case "searchLoaded":
      return changing(
        state,
        event.searchId,
        settling("search", event.requestId, (search) =>
          search.results.state === "loading"
            ? {
                ...search,
                results: {
                  state: "loaded",
                  passages: event.page.passages,
                  total: event.page.total,
                  options: event.page.options,
                  next: event.page.next,
                  more: { state: "idle" },
                },
              }
            : undefined,
        ),
      );
    case "searchFailed":
      return changing(
        state,
        event.searchId,
        settling("search", event.requestId, (search) =>
          search.results.state === "loading"
            ? {
                ...search,
                results: {
                  state: "failed",
                  message: event.message,
                  options: search.results.options,
                },
              }
            : undefined,
        ),
      );
    case "moreStarted":
      return changing(state, event.searchId, (search) =>
        search.results.state === "loaded"
          ? {
              ...search,
              results: { ...search.results, more: { state: "loading" } },
              requests: { ...search.requests, more: event.requestId },
            }
          : undefined,
      );
    case "moreLoaded":
      return changing(
        state,
        event.searchId,
        settling(
          "more",
          event.requestId,
          loadingMore((results) => ({
            ...results,
            passages: [...results.passages, ...event.page.passages],
            total: event.page.total,
            options: event.page.options,
            next: event.page.next,
            more: { state: "idle" },
          })),
        ),
      );
    case "moreFailed":
      return changing(
        state,
        event.searchId,
        settling(
          "more",
          event.requestId,
          loadingMore((results) => ({
            ...results,
            more: { state: "failed", message: event.message },
          })),
        ),
      );
    case "passageOpening":
      return changing(state, event.searchId, (search) => ({
        ...search,
        passage: { state: "loading", ref: event.ref },
        requests: { ...search.requests, passage: event.requestId },
      }));
    case "passageOpened":
      return changing(
        state,
        event.searchId,
        settling(
          "passage",
          event.requestId,
          opening({ state: "open", passage: event.passage }),
        ),
      );
    case "passageMissing":
      return changing(
        state,
        event.searchId,
        settling(
          "passage",
          event.requestId,
          opening({ state: "missing", ref: event.ref }),
        ),
      );
    case "passageFailed":
      return changing(
        state,
        event.searchId,
        settling(
          "passage",
          event.requestId,
          opening({
            state: "failed",
            ref: event.ref,
            message: event.message,
          }),
        ),
      );
    case "passageClosed":
      return changing(state, event.searchId, (search) =>
        search.passage.state === "closed"
          ? undefined
          : { ...search, passage: { state: "closed" } },
      );
    case "searchForgotten": {
      if (!state.has(event.searchId)) {
        return state;
      }
      const next = new Map(state);
      next.delete(event.searchId);
      return next;
    }
    default:
      // The compiler proves every event is handled; at runtime an unknown
      // event leaves state alone.
      event satisfies never;
      return state;
  }
}
