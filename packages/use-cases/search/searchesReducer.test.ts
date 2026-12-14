import { describe, expect, it } from "vitest";
import { closePassage } from "./closePassage";
import type { SearchEvent } from "./events";
import { forgetSearch } from "./forgetSearch";
import {
  initialSearchesState,
  searchesReducer,
  searchIn,
} from "./searchesReducer";
import {
  antony,
  aPassage,
  desertSearch,
  fold,
  pageOptions,
  searchId,
  unfilteredSearch,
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

describe("searchesReducer", () => {
  it("gives an idle Search, with no query, no Filters and nothing open, for an ID it has not seen", () => {
    expect(searchIn(initialSearchesState, "unseen")).toStrictEqual({
      query: "",
      collections: [],
      results: { state: "idle" },
      passage: { state: "closed" },
      requests: { search: null, more: null, passage: null },
    });
  });

  describe("searching", () => {
    it("records the query and Filters, and is loading, when a search starts", () => {
      const state = fold(initialSearchesState, [started("s-1")]);

      expect(search(state)).toMatchObject({
        query: "prayer",
        collections: desertSearch,
        results: { state: "loading", options: null },
      });
    });

    it("is loaded with the first page, with Load more idle", () => {
      expect(search(loaded).results).toStrictEqual({
        state: "loaded",
        passages: firstPage.passages,
        total: firstPage.total,
        options: firstPage.options,
        next: firstPage.next,
        more: { state: "idle" },
      });
    });

    it("is failed with the message when the search fails", () => {
      const state = fold(initialSearchesState, [
        started("s-1"),
        { type: "searchFailed", ...request("s-1"), message: "No luck." },
      ]);

      expect(search(state).results).toStrictEqual({
        state: "failed",
        message: "No luck.",
        options: null,
      });
    });

    it("keeps the last loaded page's options while a new search loads, and after it fails", () => {
      const reloading = fold(loaded, [started("s-2", "grace")]);
      const failed = fold(reloading, [
        { type: "searchFailed", ...request("s-2"), message: "No luck." },
      ]);
      const retrying = fold(failed, [started("s-3", "grace")]);

      expect(search(reloading).results).toStrictEqual({
        state: "loading",
        options: pageOptions,
      });
      expect(search(failed).results).toStrictEqual({
        state: "failed",
        message: "No luck.",
        options: pageOptions,
      });
      expect(search(retrying).results).toStrictEqual({
        state: "loading",
        options: pageOptions,
      });
    });

    it("keeps one Search apart from another", () => {
      const state = fold(loaded, [
        {
          type: "searchStarted",
          searchId: "launch:m-1:0",
          requestId: "s-9",
          query: "grace",
          collections: unfilteredSearch,
        },
      ]);

      expect(search(state)).toStrictEqual(search(loaded));
      expect(searchIn(state, "launch:m-1:0").query).toBe("grace");
    });
  });

  describe("loading more", () => {
    it("is loading more, keeping the Passages loaded so far", () => {
      expect(search(loadingMore).results).toMatchObject({
        state: "loaded",
        passages: firstPage.passages,
        more: { state: "loading" },
      });
    });

    it("adds the next page's Passages after the ones loaded, taking its total and cursor", () => {
      const state = fold(loadingMore, [
        { type: "moreLoaded", ...request("m-1"), page: secondPage },
      ]);

      expect(search(state).results).toStrictEqual({
        state: "loaded",
        passages: [...firstPage.passages, ...secondPage.passages],
        total: 2,
        options: pageOptions,
        next: null,
        more: { state: "idle" },
      });
    });

    it("keeps the Passages loaded so far when Load more fails", () => {
      const state = fold(loadingMore, [
        { type: "moreFailed", ...request("m-1"), message: "Not now." },
      ]);

      expect(search(state).results).toMatchObject({
        state: "loaded",
        passages: firstPage.passages,
        next: firstPage.next,
        more: { state: "failed", message: "Not now." },
      });
    });

    it("ignores Load more before any results are loaded", () => {
      const state = fold(initialSearchesState, [started("s-1")]);

      expect(
        searchesReducer(state, { type: "moreStarted", ...request("m-1") }),
      ).toBe(state);
    });
  });

  describe("opening a Passage", () => {
    it("is loading, naming the Passage", () => {
      expect(search(opening).passage).toStrictEqual({
        state: "loading",
        ref: antony,
      });
    });

    it("is open with the Passage", () => {
      const passage = aPassage();
      const state = fold(opening, [
        { type: "passageOpened", ...request("p-1"), passage },
      ]);

      expect(search(state).passage).toStrictEqual({ state: "open", passage });
    });

    it("is missing, naming the Passage, when no Passage has the ID", () => {
      const state = fold(opening, [
        { type: "passageMissing", ...request("p-1"), ref: antony },
      ]);

      expect(search(state).passage).toStrictEqual({
        state: "missing",
        ref: antony,
      });
    });

    it("is failed, naming the Passage so it can be tried again", () => {
      const state = fold(opening, [
        {
          type: "passageFailed",
          ...request("p-1"),
          ref: antony,
          message: "Not now.",
        },
      ]);

      expect(search(state).passage).toStrictEqual({
        state: "failed",
        ref: antony,
        message: "Not now.",
      });
    });

    it.each([
      ["loading", opening],
      [
        "open",
        fold(opening, [
          { type: "passageOpened", ...request("p-1"), passage: aPassage() },
        ]),
      ],
    ])("closes a Passage that is %s", (_state, state) => {
      const closed = searchesReducer(state, closePassage({ searchId }));

      expect(search(closed).passage).toStrictEqual({ state: "closed" });
    });

    it.each([
      ["already closed", loaded],
      ["in a Search it has not seen", initialSearchesState],
    ])("leaves state alone when closing a Passage %s", (_what, state) => {
      expect(searchesReducer(state, closePassage({ searchId }))).toBe(state);
    });

    it("leaves the open Passage alone when a new search starts", () => {
      const passage = aPassage();
      const state = fold(opening, [
        { type: "passageOpened", ...request("p-1"), passage },
        started("s-1", "grace"),
      ]);

      expect(search(state).passage).toStrictEqual({ state: "open", passage });
    });
  });

  describe("forgetting a Search", () => {
    it("drops the Search, so it is idle again, and keeps the others", () => {
      const other = "launch:m-1:0";
      const both = fold(loaded, [
        {
          type: "searchStarted",
          searchId: other,
          requestId: "s-9",
          query: "grace",
          collections: unfilteredSearch,
        },
      ]);

      const state = searchesReducer(both, forgetSearch({ searchId: other }));

      expect(state.has(other)).toBe(false);
      expect(searchIn(state, other)).toStrictEqual(
        searchIn(initialSearchesState, other),
      );
      expect(search(state)).toStrictEqual(search(loaded));
    });

    it("ignores the outcome of a request still in flight when it was forgotten", () => {
      const state = fold(initialSearchesState, [
        started("s-1"),
        forgetSearch({ searchId }),
        { type: "searchLoaded", ...request("s-1"), page: firstPage },
      ]);

      expect(search(state).results).toStrictEqual({ state: "idle" });
    });

    it("leaves state alone when forgetting a Search it does not hold", () => {
      expect(
        searchesReducer(loaded, forgetSearch({ searchId: "unseen" })),
      ).toBe(loaded);
    });
  });

  it("leaves state alone for an event it does not know", () => {
    const unknown = {
      type: "searchRemembered",
      searchId,
    } as unknown as SearchEvent;

    expect(searchesReducer(loaded, unknown)).toBe(loaded);
  });
});
