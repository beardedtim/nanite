import { describe, expect, it } from "vitest";
import { createInMemorySearch } from "./inMemorySearch";
import {
  bothCollections,
  everyFilter,
  inOne,
  page,
  pages,
  refs,
  signal,
  twoCollections,
} from "./testPassages";

/** How many Passages of `twoCollections` match `bothCollections`. */
const twoCollectionsMatches = 4;

describe("createInMemorySearch with several Collections", () => {
  it("merges their matches into one list by score, ties in the request's Collection order", async () => {
    const search = createInMemorySearch({ collections: twoCollections });

    const found = await page(search, bothCollections);

    expect(refs(found)).toStrictEqual([
      "one/thrice",
      "two/twice",
      "one/once",
      "two/also-once",
    ]);
    expect(found.total).toBe(found.passages.length);
  });

  it("breaks ties by the request's Collection order, not the search's", async () => {
    const search = createInMemorySearch({ collections: twoCollections });

    const found = await page(search, {
      ...bothCollections,
      collections: bothCollections.collections.toReversed(),
    });

    expect(refs(found)).toStrictEqual([
      "one/thrice",
      "two/twice",
      "two/also-once",
      "one/once",
    ]);
  });

  it("searches only the Collections asked for", async () => {
    const search = createInMemorySearch({ collections: twoCollections });

    const found = await page(search, {
      query: "manna",
      collections: [{ collectionId: "two", filters: {} }],
    });

    expect(refs(found)).toStrictEqual(["two/twice", "two/also-once"]);
    expect(Object.keys(found.options)).toStrictEqual(["two"]);
  });

  it("applies each Collection's Filters to its own Passages only", async () => {
    const search = createInMemorySearch({ collections: twoCollections });

    const found = await page(search, {
      query: "manna",
      collections: [
        {
          collectionId: "one",
          filters: { work: { kind: "text", value: "thrice" } },
        },
        { collectionId: "two", filters: {} },
      ],
    });

    expect(refs(found)).toStrictEqual([
      "one/thrice",
      "two/twice",
      "two/also-once",
    ]);
  });

  it("pages through the merged list, repeating and skipping nothing", async () => {
    const search = createInMemorySearch({
      collections: twoCollections,
      pageSize: 3,
    });

    const found = await pages(search, bothCollections);

    expect(found.map(refs)).toStrictEqual([
      ["one/thrice", "two/twice", "one/once"],
      ["two/also-once"],
    ]);
    expect(found.map((each) => each.total)).toStrictEqual([
      twoCollectionsMatches,
      twoCollectionsMatches,
    ]);
  });

  it("lists the Collections it serves, as a Manifest declares them", () => {
    const search = createInMemorySearch({ collections: twoCollections });

    expect(search.collections).toStrictEqual([
      {
        id: "one",
        label: "Label one",
        description: "Description one",
        filters: everyFilter,
      },
      {
        id: "two",
        label: "Label two",
        description: "Description two",
        filters: everyFilter,
      },
    ]);
  });

  describe("rejecting", () => {
    const search = createInMemorySearch({ collections: twoCollections });

    it.each([
      ["no Collection", { query: "manna", collections: [] }],
      [
        "a Collection it does not serve",
        {
          query: "manna",
          collections: [{ collectionId: "three", filters: {} }],
        },
      ],
      [
        "a Collection twice",
        {
          query: "manna",
          collections: [
            { collectionId: "one", filters: {} },
            { collectionId: "one", filters: {} },
          ],
        },
      ],
      [
        "a Filter the Collection does not declare",
        inOne("manna", { colour: { kind: "choice", value: "red" } }),
      ],
      [
        "a value of another kind",
        inOne("manna", { year: { kind: "choice", value: "100" } }),
      ],
      [
        "a range with neither end",
        inOne("manna", { year: { kind: "range", from: null, to: null } }),
      ],
      [
        "a range from above to",
        inOne("manna", { year: { kind: "range", from: 300, to: 200 } }),
      ],
      ["a blank text", inOne("manna", { work: { kind: "text", value: " " } })],
      [
        "an empty choice",
        inOne("manna", { era: { kind: "choice", value: "" } }),
      ],
    ] as const)("rejects a request with %s", async (_, request) => {
      const answer = await search.search(request, signal());

      expect(answer).toMatchObject({ ok: false, error: { kind: "rejected" } });
    });
  });
});
