import type { CollectionFilters } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createInMemorySearch } from "./inMemorySearch";
import {
  breadCollection,
  breadCorpus,
  collection,
  ids,
  inOne,
  option,
  page,
  passage,
} from "./testPassages";

const choice = (value: string) => ({ kind: "choice", value }) as const;
const range = (from: number | null, to: number | null) =>
  ({ kind: "range", from, to }) as const;
const text = (value: string) => ({ kind: "text", value }) as const;

// Bread was written in 100, wine in 200 and desert in 300.
const afterBread = 150;
const wineYear = 200;
const afterWine = 250;
const afterAll = 500;

/** `breadCorpus`, its traditions 2 and 3 in one family. */
const families = collection("one", breadCorpus, {
  families: new Map([
    ["Tradition 2", "Family X"],
    ["Tradition 3", "Family X"],
  ]),
});

describe("createInMemorySearch filters", () => {
  it.each([
    ["author", { author: choice("Author B") }, ["wine"]],
    ["era", { era: choice("Era 2") }, ["desert"]],
    ["tradition", { tradition: choice("Tradition 2") }, ["wine", "desert"]],
    [
      "any one of a Passage's traditions",
      { tradition: choice("Tradition 3") },
      ["desert"],
    ],
    ["a year from", { year: range(afterBread, null) }, ["wine", "desert"]],
    ["a year to", { year: range(null, wineYear) }, ["bread", "wine"]],
    [
      "one year, both ends included",
      { year: range(wineYear, wineYear) },
      ["wine"],
    ],
    ["the work's title, in any case", { work: text("DESERT") }, ["desert"]],
    [
      "part of the work's title, trimmed",
      { work: text(" work ") },
      ["bread", "wine"],
    ],
    [
      "every Filter at once",
      {
        author: choice("Author C"),
        era: choice("Era 2"),
        tradition: choice("Tradition 2"),
        year: range(afterWine, null),
        work: text("life"),
      },
      ["desert"],
    ],
  ] as const)(
    "limits the matches by %s, and counts only those",
    async (_, filters: CollectionFilters, expected) => {
      const search = createInMemorySearch({ collections: [breadCollection] });

      const found = await page(search, inOne("bread", filters));

      expect(ids(found)).toStrictEqual(expected);
      expect(found.total).toBe(expected.length);
    },
  );

  it("matches a choice's value exactly", async () => {
    const search = createInMemorySearch({ collections: [breadCollection] });

    const found = await page(
      search,
      inOne("bread", { author: choice("author b") }),
    );

    expect(found.total).toBe(0);
  });

  it("leaves a Passage with no year or no work out of those Filters", async () => {
    const search = createInMemorySearch({
      collections: [
        collection("one", [
          passage("undated", { year: null, work: null }),
          passage("dated"),
        ]),
      ],
    });

    const byYear = await page(
      search,
      inOne("", { year: range(null, afterAll) }),
    );
    const byWork = await page(search, inOne("", { work: text("work") }));

    expect(ids(byYear)).toStrictEqual(["dated"]);
    expect(ids(byWork)).toStrictEqual(["dated"]);
  });

  it("matches a tradition's family, through any tradition under it", async () => {
    const search = createInMemorySearch({ collections: [families] });

    const found = await page(
      search,
      inOne("bread", { tradition: choice("Family X") }),
    );

    expect(ids(found)).toStrictEqual(["wine", "desert"]);
  });

  describe("options", () => {
    it("lists each choice Filter's values among the matches, counted, in corpus order", async () => {
      const search = createInMemorySearch({
        collections: [
          collection("one", [
            ...breadCorpus,
            passage("other", { author: "D" }),
          ]),
        ],
      });

      const found = await page(search, inOne("bread"));

      expect(found.options).toStrictEqual({
        one: {
          author: [
            option("Author A", 1),
            option("Author B", 1),
            option("Author C", 1),
          ],
          era: [option("Era 1", 2), option("Era 2", 1)],
          tradition: [
            option("Tradition 1", 1),
            option("Tradition 2", 2),
            option("Tradition 3", 1),
          ],
        },
      });
    });

    it("counts each Filter's values under every other Filter, but not itself", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });

      const found = await page(
        search,
        inOne("bread", {
          author: choice("Author B"),
          year: range(afterBread, null),
        }),
      );

      expect(found.options).toStrictEqual({
        one: {
          author: [option("Author B", 1), option("Author C", 1)],
          era: [option("Era 1", 1)],
          tradition: [option("Tradition 2", 1)],
        },
      });
    });

    it("lists a family, counted over its traditions, before the traditions under it", async () => {
      const search = createInMemorySearch({ collections: [families] });

      const found = await page(search, inOne("bread"));

      expect(found.options).toMatchObject({
        one: {
          tradition: [
            option("Tradition 1", 1),
            option("Family X", 2),
            option("Tradition 2", 2, "Family X"),
            option("Tradition 3", 1, "Family X"),
          ],
        },
      });
    });

    it("leaves out an unknown era, and no traditions", async () => {
      const search = createInMemorySearch({
        collections: [
          collection("one", [
            passage("verse", { era: null, traditions: [] }),
            passage("other"),
          ]),
        ],
      });

      const found = await page(search, inOne("text"));

      expect(ids(found)).toStrictEqual(["verse", "other"]);
      expect(found.options).toMatchObject({
        one: {
          era: [option("Era 1", 1)],
          tradition: [option("Tradition 1", 1)],
        },
      });
    });

    it("lists options only for the choice Filters a Collection declares", async () => {
      const search = createInMemorySearch({
        collections: [
          collection("one", breadCorpus, {
            filters: [
              { kind: "choice", key: "era", label: "Era" },
              { kind: "range", key: "year", label: "Year" },
            ],
          }),
        ],
      });

      const found = await page(search, inOne("bread"));

      expect(found.options).toStrictEqual({
        one: { era: [option("Era 1", 2), option("Era 2", 1)] },
      });
    });
  });
});
