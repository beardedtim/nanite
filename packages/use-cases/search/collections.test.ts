import { describe, expect, it } from "vitest";
import {
  everyCollection,
  filterCount,
  fits,
  fitting,
  fittingOrEvery,
  unfiltered,
  withCollection,
  withFilter,
  withoutCollection,
} from "./collections";
import type { Collection, CollectionSearch, FilterDefinition } from "./search";

const tradition: FilterDefinition = {
  kind: "choice",
  key: "tradition",
  label: "Tradition",
};
const year: FilterDefinition = { kind: "range", key: "year", label: "Year" };
const work: FilterDefinition = { kind: "text", key: "work", label: "Work" };

const writings: Collection = {
  id: "ccel",
  label: "Writings",
  description: "The Fathers",
  filters: [tradition, year, work],
};
const bible: Collection = {
  id: "bible",
  label: "Bible",
  description: "Bible verses",
  filters: [],
};
const sefaria: Collection = {
  id: "sefaria",
  label: "Sefaria",
  description: "Jewish texts",
  filters: [],
};
const collections = [writings, bible, sefaria];

const anglican = { kind: "choice", value: "anglican" } as const;
const filtered: readonly CollectionSearch[] = [
  { collectionId: "ccel", filters: { tradition: anglican } },
  { collectionId: "bible", filters: {} },
];

describe("everyCollection", () => {
  it("chooses every Collection, unfiltered, in the Manifest's order", () => {
    expect(everyCollection(collections)).toStrictEqual([
      { collectionId: "ccel", filters: {} },
      { collectionId: "bible", filters: {} },
      { collectionId: "sefaria", filters: {} },
    ]);
  });

  it("chooses none when there are no Collections", () => {
    expect(everyCollection([])).toStrictEqual([]);
  });
});

describe("fits", () => {
  it.each([
    ["a choice", tradition, anglican, true],
    ["an empty choice", tradition, { kind: "choice", value: "" }, false],
    [
      "a range with both ends",
      year,
      { kind: "range", from: 300, to: 400 },
      true,
    ],
    [
      "a range with one end",
      year,
      { kind: "range", from: null, to: 400 },
      true,
    ],
    [
      "one year, both ends equal",
      year,
      { kind: "range", from: 380, to: 380 },
      true,
    ],
    [
      "a range with no ends",
      year,
      { kind: "range", from: null, to: null },
      false,
    ],
    [
      "a range from above to",
      year,
      { kind: "range", from: 400, to: 300 },
      false,
    ],
    [
      "a range that is not a number",
      year,
      { kind: "range", from: Number.NaN, to: null },
      false,
    ],
    ["a text", work, { kind: "text", value: "Confessions" }, true],
    ["a blank text", work, { kind: "text", value: "   " }, false],
    ["a value of another kind", year, anglican, false],
  ] as const)("takes %s: %s", (_case, definition, value, expected) => {
    expect(fits(definition, value)).toBe(expected);
  });
});

describe("fitting", () => {
  it("keeps what the Collections still declare", () => {
    expect(fitting(filtered, collections)).toStrictEqual(filtered);
  });

  it("drops a Collection no longer listed, with its Filters", () => {
    expect(fitting(filtered, [bible])).toStrictEqual([
      { collectionId: "bible", filters: {} },
    ]);
  });

  it("drops a Filter no longer declared, or now of another kind", () => {
    const changed: Collection = {
      ...writings,
      filters: [{ kind: "text", key: "tradition", label: "Tradition" }],
    };
    const chosen: readonly CollectionSearch[] = [
      {
        collectionId: "ccel",
        filters: {
          tradition: anglican,
          gone: { kind: "text", value: "x" },
        },
      },
    ];

    expect(fitting(chosen, [changed])).toStrictEqual([
      { collectionId: "ccel", filters: {} },
    ]);
  });

  it("keeps the first of a repeated Collection", () => {
    const repeated: readonly CollectionSearch[] = [
      ...filtered,
      { collectionId: "ccel", filters: {} },
    ];

    expect(fitting(repeated, collections)).toStrictEqual(filtered);
  });
});

describe("fittingOrEvery", () => {
  it("keeps the chosen Collections that fit, with their Filters", () => {
    expect(fittingOrEvery(filtered, collections)).toStrictEqual(filtered);
  });

  it("chooses every Collection when none were chosen", () => {
    expect(fittingOrEvery(undefined, collections)).toStrictEqual(
      everyCollection(collections),
    );
    expect(fittingOrEvery([], collections)).toStrictEqual(
      everyCollection(collections),
    );
  });

  it("chooses every Collection when none of those chosen is listed", () => {
    const stale = [{ collectionId: "gone", filters: {} }];

    expect(fittingOrEvery(stale, collections)).toStrictEqual(
      everyCollection(collections),
    );
  });
});

describe("choosing Collections", () => {
  it("clears every Filter for a new query, keeping the Collections", () => {
    expect(unfiltered(filtered)).toStrictEqual([
      { collectionId: "ccel", filters: {} },
      { collectionId: "bible", filters: {} },
    ]);
  });

  it("adds a Collection unfiltered, in the Manifest's order", () => {
    const chosen = [{ collectionId: "sefaria", filters: {} }];

    expect(withCollection(chosen, "ccel", collections)).toStrictEqual([
      { collectionId: "ccel", filters: {} },
      { collectionId: "sefaria", filters: {} },
    ]);
  });

  it("leaves a Collection already chosen as it is", () => {
    expect(withCollection(filtered, "ccel", collections)).toBe(filtered);
  });

  it("removes a Collection with its Filters", () => {
    expect(withoutCollection(filtered, "ccel")).toStrictEqual([
      { collectionId: "bible", filters: {} },
    ]);
  });

  it("never removes the last Collection", () => {
    const last = [{ collectionId: "bible", filters: {} }];

    expect(withoutCollection(last, "bible")).toBe(last);
  });
});

describe("withFilter", () => {
  it("sets a Filter on its Collection only", () => {
    const year380 = { kind: "range", from: 380, to: 380 } as const;

    expect(withFilter(filtered, "ccel", "year", year380)).toStrictEqual([
      { collectionId: "ccel", filters: { tradition: anglican, year: year380 } },
      { collectionId: "bible", filters: {} },
    ]);
  });

  it("clears a Filter with null", () => {
    expect(withFilter(filtered, "ccel", "tradition", null)).toStrictEqual([
      { collectionId: "ccel", filters: {} },
      { collectionId: "bible", filters: {} },
    ]);
  });

  it("counts the Filters set across Collections", () => {
    expect(filterCount(filtered)).toBe(1);
    expect(filterCount(unfiltered(filtered))).toBe(0);
  });
});
