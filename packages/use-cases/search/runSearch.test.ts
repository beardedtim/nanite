import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import { runSearch, searchFailedMessage } from "./runSearch";
import { searchIn } from "./searchesReducer";
import {
  aPage,
  desertSearch,
  errors,
  fakeSearchApi,
  fold,
  portsFor,
  searchId,
  unfilteredSearch,
} from "./testSearch";

const input = {
  searchId,
  requestId: "r-1",
  query: "prayer",
  collections: desertSearch,
};

describe("runSearch", () => {
  it("starts with the query and Filters, then reports the first page and returns it", async () => {
    const page = aPage();
    const { api } = fakeSearchApi({ page });

    const { events, result } = await drain(runSearch(input, portsFor(api)));

    expect(events).toStrictEqual([
      {
        type: "searchStarted",
        searchId,
        requestId: "r-1",
        query: "prayer",
        collections: desertSearch,
      },
      { type: "searchLoaded", searchId, requestId: "r-1", page },
    ]);
    expect(result).toStrictEqual(page);
  });

  it("asks for the first page, with no cursor, on the caller's signal", async () => {
    const { api, searched } = fakeSearchApi();
    const { signal } = new AbortController();

    await drain(runSearch(input, { search: api, signal }));

    expect(searched).toStrictEqual([
      { request: { query: "prayer", collections: desertSearch }, signal },
    ]);
  });

  it("records the query and Filters on the Search as it starts", async () => {
    const { api } = fakeSearchApi();
    const generator = runSearch(
      { ...input, collections: unfilteredSearch },
      portsFor(api),
    );

    const first = await generator.next();
    const search = searchIn(
      fold(new Map(), first.done === true ? [] : [first.value]),
      searchId,
    );

    expect(search).toMatchObject({
      query: "prayer",
      collections: unfilteredSearch,
      results: { state: "loading" },
    });
  });

  it.each(errors)(
    "reports searchFailed, with a message for the User, when the API answers %s",
    async (_kind, error) => {
      const { api } = fakeSearchApi({ failing: error });

      const { events, result } = await drain(runSearch(input, portsFor(api)));

      expect(events.slice(1)).toStrictEqual([
        {
          type: "searchFailed",
          searchId,
          requestId: "r-1",
          message: "Could not search right now.",
        },
      ]);
      expect(result).toBeUndefined();
      expect(searchFailedMessage).toBe("Could not search right now.");
    },
  );
});
