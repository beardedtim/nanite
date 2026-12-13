import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import { loadMorePassages, moreFailedMessage } from "./loadMorePassages";
import {
  aPage,
  aSummary,
  desertFilters,
  errors,
  fakeSearchApi,
  portsFor,
  searchId,
} from "./testSearch";

const input = {
  searchId,
  requestId: "r-2",
  query: "prayer",
  filters: desertFilters,
  cursor: "cursor-1",
};

describe("loadMorePassages", () => {
  it("starts, then reports the next page and returns it", async () => {
    const page = aPage({
      passages: [aSummary({ id: "cassian-1" })],
      next: null,
    });
    const { api } = fakeSearchApi({ page });

    const { events, result } = await drain(
      loadMorePassages(input, portsFor(api)),
    );

    expect(events).toStrictEqual([
      { type: "moreStarted", searchId, requestId: "r-2" },
      { type: "moreLoaded", searchId, requestId: "r-2", page },
    ]);
    expect(result).toStrictEqual(page);
  });

  it("asks for the page after the cursor, with the same query and Filters", async () => {
    const { api, searched } = fakeSearchApi();
    const { signal } = new AbortController();

    await drain(loadMorePassages(input, { search: api, signal }));

    expect(searched).toStrictEqual([
      {
        request: {
          query: "prayer",
          filters: desertFilters,
          cursor: "cursor-1",
        },
        signal,
      },
    ]);
  });

  it.each(errors)(
    "reports moreFailed, with a message for the User, when the API answers %s",
    async (_kind, error) => {
      const { api } = fakeSearchApi({ failing: error });

      const { events, result } = await drain(
        loadMorePassages(input, portsFor(api)),
      );

      expect(events.slice(1)).toStrictEqual([
        {
          type: "moreFailed",
          searchId,
          requestId: "r-2",
          message: "Could not load more passages.",
        },
      ]);
      expect(result).toBeUndefined();
      expect(moreFailedMessage).toBe("Could not load more passages.");
    },
  );
});
