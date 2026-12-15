import { describe, expect, it } from "vitest";
import type { FeatureCallPart } from "../chat/conversation";
import { readSearchStart, searchStartName } from "./searchCalls";

function call(
  name: string,
  args: FeatureCallPart["args"] = {},
): FeatureCallPart {
  return { kind: "featureCall", name, args };
}

describe("readSearchStart", () => {
  it("reads the query of a search:start call", () => {
    expect(
      readSearchStart(call(searchStartName, { query: "grace" })),
    ).toStrictEqual({ query: "grace" });
  });

  it("trims the query", () => {
    expect(
      readSearchStart(call(searchStartName, { query: "  desert prayer \n" })),
    ).toStrictEqual({ query: "desert prayer" });
  });

  it.each([
    ["empty", ""],
    ["only spaces", "   "],
  ])("refuses a query that is %s", (_what, query) => {
    expect(readSearchStart(call(searchStartName, { query }))).toBeUndefined();
  });

  it("refuses a call with no query", () => {
    expect(readSearchStart(call(searchStartName))).toBeUndefined();
  });

  it("refuses a query that is not text", () => {
    expect(
      readSearchStart(call(searchStartName, { query: 7 })),
    ).toBeUndefined();
  });

  it("ignores args it does not know", () => {
    expect(
      readSearchStart(
        call(searchStartName, { query: "grace", era: "Ante-Nicene", page: 2 }),
      ),
    ).toStrictEqual({ query: "grace" });
  });

  it("reads the Collections a call names, each with its Filters", () => {
    const collections = [
      {
        collectionId: "ccel",
        filters: {
          author: { kind: "choice", value: "augustine" },
          year: { kind: "range", from: 350, to: null },
          work: { kind: "text", value: "Confessions" },
        },
      },
      { collectionId: "bible", filters: {} },
    ];

    expect(
      readSearchStart(call(searchStartName, { query: "grace", collections })),
    ).toStrictEqual({ query: "grace", collections });
  });

  it("trims a choice or text value, and reads no Filters as none", () => {
    expect(
      readSearchStart(
        call(searchStartName, {
          query: "grace",
          collections: [
            {
              collectionId: "ccel",
              filters: { work: { kind: "text", value: " Confessions " } },
            },
            { collectionId: "bible" },
          ],
        }),
      ),
    ).toStrictEqual({
      query: "grace",
      collections: [
        {
          collectionId: "ccel",
          filters: { work: { kind: "text", value: "Confessions" } },
        },
        { collectionId: "bible", filters: {} },
      ],
    });
  });

  it.each([
    ["no kind", { value: "augustine" }],
    ["a kind it does not know", { kind: "colour", value: "red" }],
    ["a blank choice", { kind: "choice", value: "  " }],
    ["a choice that is not text", { kind: "choice", value: 7 }],
    ["a range with no ends", { kind: "range", from: null, to: null }],
    ["a range from above to", { kind: "range", from: 400, to: 300 }],
    ["a blank text", { kind: "text", value: "" }],
  ])("drops a Filter value with %s, keeping the rest", (_case, value) => {
    expect(
      readSearchStart(
        call(searchStartName, {
          query: "grace",
          collections: [
            {
              collectionId: "ccel",
              filters: {
                bad: value,
                author: { kind: "choice", value: "augustine" },
              },
            },
          ],
        }),
      ),
    ).toStrictEqual({
      query: "grace",
      collections: [
        {
          collectionId: "ccel",
          filters: { author: { kind: "choice", value: "augustine" } },
        },
      ],
    });
  });

  it("drops a Collection it cannot read, keeping the rest", () => {
    expect(
      readSearchStart(
        call(searchStartName, {
          query: "grace",
          collections: [
            { filters: {} },
            { collectionId: "" },
            "bible",
            { collectionId: "ccel", filters: "none" },
            { collectionId: "bible", filters: {} },
          ],
        }),
      ),
    ).toStrictEqual({
      query: "grace",
      collections: [{ collectionId: "bible", filters: {} }],
    });
  });

  it.each([
    ["not a list", "ccel"],
    ["an empty list", []],
    ["a list of nothing it can read", [{ id: "ccel" }]],
  ])(
    "reads only the query when the Collections are %s",
    (_case, collections) => {
      expect(
        readSearchStart(call(searchStartName, { query: "grace", collections })),
      ).toStrictEqual({ query: "grace" });
    },
  );

  it.each(["notes:open", "search:open", "searches:start"])(
    "refuses a call named %s",
    (name) => {
      expect(readSearchStart(call(name, { query: "grace" }))).toBeUndefined();
    },
  );
});
