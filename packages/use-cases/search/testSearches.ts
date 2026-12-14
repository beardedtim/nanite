import type { SearchEvent } from "./events";
import {
  initialSearchesState,
  type SearchesState,
  type SearchState,
  searchIn,
} from "./searchesReducer";
import {
  antony,
  aPage,
  aSummary,
  cassian,
  desertSearch,
  fold,
  searchId,
} from "./testSearch";

/**
 * Searches in each state, made by folding the events that lead there, for the
 * reducer tests. Not exported from the package.
 */

export const request = (requestId: string) => ({ searchId, requestId });

export const started = (requestId: string, query = "prayer"): SearchEvent => ({
  type: "searchStarted",
  ...request(requestId),
  query,
  collections: desertSearch,
});

export const firstPage = aPage();
export const secondPage = aPage({
  passages: [aSummary({ ref: cassian, title: "On ceaseless prayer" })],
  total: 2,
  next: null,
});

/** A Search with its first page loaded by request `s-1`. */
export const loaded = fold(initialSearchesState, [
  started("s-1"),
  { type: "searchLoaded", ...request("s-1"), page: firstPage },
]);

/** `loaded`, loading more with request `m-1`. */
export const loadingMore = fold(loaded, [
  { type: "moreStarted", ...request("m-1") },
]);

/** A Search opening Passage `antony-44` with request `p-1`. */
export const opening = fold(initialSearchesState, [
  { type: "passageOpening", ...request("p-1"), ref: antony },
]);

export function search(state: SearchesState): SearchState {
  return searchIn(state, searchId);
}
