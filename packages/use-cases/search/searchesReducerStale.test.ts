import { describe, expect, it } from "vitest";
import { closePassage } from "./closePassage";
import { initialSearchesState, searchesReducer } from "./searchesReducer";
import {
  antony,
  aPage,
  aPassage,
  aSummary,
  cassian,
  fathers,
  fold,
  searchId,
} from "./testSearch";
import {
  firstPage,
  loaded,
  loadingMore,
  opening,
  request,
  search,
  secondPage,
  started,
} from "./testSearches";

// A newer request of the same kind always wins: an older one's outcome,
// arriving late, changes nothing.
describe("searchesReducer with stale requests", () => {
  const searchingAgain = fold(loaded, [started("s-2", "grace")]);

  it.each([
    [
      "an older search's page",
      { type: "searchLoaded", ...request("s-1"), page: secondPage },
    ],
    [
      "an older search's failure",
      { type: "searchFailed", ...request("s-1"), message: "Late." },
    ],
  ] as const)("ignores %s once a newer search has started", (_what, late) => {
    expect(searchesReducer(searchingAgain, late)).toBe(searchingAgain);
  });

  it("shows only the newer search's page when the older one answers last", () => {
    const newer = aPage({
      passages: [aSummary({ ref: { collectionId: fathers, id: "newer" } })],
    });
    const state = fold(searchingAgain, [
      { type: "searchLoaded", ...request("s-2"), page: newer },
      { type: "searchLoaded", ...request("s-1"), page: secondPage },
    ]);

    expect(search(state)).toMatchObject({
      query: "grace",
      results: { state: "loaded", passages: newer.passages },
    });
  });

  it.each([
    ["page", { type: "moreLoaded", ...request("m-1"), page: secondPage }],
    ["failure", { type: "moreFailed", ...request("m-1"), message: "Late." }],
  ] as const)(
    "ignores a Load more's %s once a newer Load more has started",
    (_what, late) => {
      const state = fold(loadingMore, [
        { type: "moreStarted", ...request("m-2") },
      ]);

      expect(searchesReducer(state, late)).toBe(state);
    },
  );

  it("ignores a Load more's page once a new search has started and loaded", () => {
    const state = fold(loadingMore, [
      started("s-2", "grace"),
      { type: "searchLoaded", ...request("s-2"), page: firstPage },
    ]);

    expect(
      searchesReducer(state, {
        type: "moreLoaded",
        ...request("m-1"),
        page: secondPage,
      }),
    ).toBe(state);
  });

  it.each([
    [
      "opened",
      { type: "passageOpened", ...request("p-1"), passage: aPassage() },
    ],
    ["missing", { type: "passageMissing", ...request("p-1"), ref: antony }],
    [
      "failed",
      {
        type: "passageFailed",
        ...request("p-1"),
        ref: antony,
        message: "Late.",
      },
    ],
  ] as const)(
    "ignores an older open's %s once a newer open has started",
    (_what, late) => {
      const state = fold(opening, [
        { type: "passageOpening", ...request("p-2"), ref: cassian },
      ]);

      expect(searchesReducer(state, late)).toBe(state);
      expect(search(state).passage).toStrictEqual({
        state: "loading",
        ref: cassian,
      });
    },
  );

  it("ignores an open that ends after its Passage was closed", () => {
    const state = searchesReducer(opening, closePassage({ searchId }));

    expect(
      searchesReducer(state, {
        type: "passageOpened",
        ...request("p-1"),
        passage: aPassage(),
      }),
    ).toBe(state);
  });

  it("ignores an outcome for a Search it has not seen", () => {
    expect(
      searchesReducer(initialSearchesState, {
        type: "searchLoaded",
        ...request("s-1"),
        page: firstPage,
      }),
    ).toBe(initialSearchesState);
  });
});
