import { describe, expect, it } from "vitest";
import {
  apiOnSoren,
  fakeSoren,
  postSearch,
  searchBody,
  searchCalls,
  sorenNeverCalled,
} from "./soren";

const badRequest = 400;
const unauthorized = 401;
/** The longest cursor the API passes on is 512 characters. */
const longestCursor = 512;
const tooLongCursor = "x".repeat(longestCursor + 1);

describe("POST /v0/search: what it refuses without asking Soren", () => {
  it("answers 401 without a token, and never reaches Soren", async () => {
    const response = await postSearch(
      apiOnSoren(sorenNeverCalled()),
      searchBody(),
      { token: undefined },
    );

    expect(response.status).toBe(unauthorized);
    expect(await response.json()).toStrictEqual({
      error: "Sign in to use the API.",
    });
  });

  it.each<[string, unknown]>([
    ["a body that is not JSON", "{"],
    ["a body that is not an object", "[]"],
    ["no words", { collections: [{ collectionId: "ccel", filters: {} }] }],
    ["blank words", searchBody({ query: "   " })],
    ["no Collections", searchBody({ collections: [] })],
    [
      "a Collection with no filters object",
      searchBody({ collections: [{ collectionId: "ccel" }] }),
    ],
    [
      "a Filter value with no kind",
      searchBody({
        collections: [
          { collectionId: "ccel", filters: { author: { value: "x" } } },
        ],
      }),
    ],
    [
      "a Filter value of a kind there is none of",
      searchBody({
        collections: [
          {
            collectionId: "ccel",
            filters: { author: { kind: "many", value: "x" } },
          },
        ],
      }),
    ],
    [
      "a blank choice",
      searchBody({
        collections: [
          {
            collectionId: "ccel",
            filters: { author: { kind: "choice", value: " " } },
          },
        ],
      }),
    ],
    [
      "a range with neither end",
      searchBody({
        collections: [
          {
            collectionId: "ccel",
            filters: { year: { kind: "range", from: null, to: null } },
          },
        ],
      }),
    ],
    [
      "a range from above its to",
      searchBody({
        collections: [
          {
            collectionId: "ccel",
            filters: { year: { kind: "range", from: 400, to: 300 } },
          },
        ],
      }),
    ],
    ["a cursor that is not text", searchBody({ cursor: 10 })],
  ])("answers 400 to %s", async (_case, body) => {
    const response = await postSearch(apiOnSoren(sorenNeverCalled()), body);

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual({
      error: "This is not a valid search.",
    });
  });

  it.each(["", "has spaces", "a/b", tooLongCursor])(
    "answers 400 to the cursor %j, which the API never passed on",
    async (cursor) => {
      const response = await postSearch(
        apiOnSoren(sorenNeverCalled()),
        searchBody({ cursor }),
      );

      expect(response.status).toBe(badRequest);
      expect(await response.json()).toStrictEqual({
        error: "This search's cursor is not one the API made.",
      });
    },
  );

  it.each<[string, unknown, string]>([
    [
      "a Collection there is none of",
      [{ collectionId: "talmud", filters: {} }],
      "This search names a Collection there is none of.",
    ],
    [
      "a Collection twice",
      [
        { collectionId: "ccel", filters: {} },
        { collectionId: "ccel", filters: {} },
      ],
      "This search names a Collection more than once.",
    ],
    [
      "a Filter the Collection does not offer",
      [
        {
          collectionId: "bible",
          filters: { author: { kind: "choice", value: "augustine" } },
        },
      ],
      "This search sets a Filter its Collection does not offer.",
    ],
    [
      "a Filter set to a value of another kind",
      [
        {
          collectionId: "ccel",
          filters: { author: { kind: "text", value: "augustine" } },
        },
      ],
      "This search sets a Filter to a value of the wrong kind.",
    ],
  ])(
    "answers 400 to %s, asking Soren only for its sources",
    async (_case, collections, error) => {
      const { soren, calls } = fakeSoren();

      const response = await postSearch(
        apiOnSoren(soren),
        searchBody({ collections }),
      );

      expect(response.status).toBe(badRequest);
      expect(await response.json()).toStrictEqual({ error });
      expect(searchCalls(calls)).toStrictEqual([]);
    },
  );
});
