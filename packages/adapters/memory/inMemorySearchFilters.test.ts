import type { SearchPage, SearchRequest } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createInMemorySearch, type InMemorySearch } from "./inMemorySearch";
import {
  anyFilters,
  breadCorpus,
  ids,
  options,
  passage,
  signal,
} from "./testPassages";

/** The page `search` answers for `request`; throws when it fails. */
async function page(
  search: InMemorySearch,
  request: SearchRequest,
): Promise<SearchPage> {
  const answer = await search.search(request, signal());
  if (!answer.ok) {
    throw new Error(`the search failed: ${answer.error.kind}`);
  }
  return answer.value;
}

describe("createInMemorySearch", () => {
  describe("filters", () => {
    it.each([
      ["author", { ...anyFilters, author: "Author B" }, ["wine"]],
      ["era", { ...anyFilters, era: "Era 2" }, ["desert"]],
      [
        "tradition",
        { ...anyFilters, tradition: "Tradition 2" },
        ["wine", "desert"],
      ],
      [
        "any one of a Passage's traditions",
        { ...anyFilters, tradition: "Tradition 3" },
        ["desert"],
      ],
      [
        "type, which none of its Passages has",
        { ...anyFilters, type: "bible" },
        [],
      ],
      [
        "every Filter but type at once",
        {
          type: null,
          author: "Author C",
          era: "Era 2",
          tradition: "Tradition 2",
        },
        ["desert"],
      ],
    ] as const)(
      "limits the matches by %s, and counts only those",
      async (_, filters, expected) => {
        const search = createInMemorySearch({ passages: breadCorpus });

        const found = await page(search, { query: "bread", filters });

        expect(ids(found)).toStrictEqual(expected);
        expect(found.total).toBe(expected.length);
      },
    );

    it("matches a Filter's value exactly", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });

      const found = await page(search, {
        query: "bread",
        filters: { ...anyFilters, author: "author b" },
      });

      expect(found.total).toBe(0);
    });

    it("lists facets from every match, ignoring the Filters, in corpus order", async () => {
      const search = createInMemorySearch({
        passages: [...breadCorpus, passage("other", { author: "Author D" })],
      });

      const found = await page(search, {
        query: "bread",
        filters: {
          type: null,
          author: "Author C",
          era: "Era 2",
          tradition: "Tradition 2",
        },
      });

      expect(found.facets).toStrictEqual({
        types: [],
        authors: options("Author A", "Author B", "Author C"),
        eras: options("Era 1", "Era 2"),
        traditions: options("Tradition 1", "Tradition 2", "Tradition 3"),
      });
    });

    it("leaves an unknown era, and no traditions, out of the facets", async () => {
      const search = createInMemorySearch({
        passages: [
          passage("verse", { era: null, traditions: [] }),
          passage("other"),
        ],
      });

      const found = await page(search, { query: "text", filters: anyFilters });

      expect(ids(found)).toStrictEqual(["verse", "other"]);
      expect(found.facets.eras).toStrictEqual(options("Era 1"));
      expect(found.facets.traditions).toStrictEqual(options("Tradition 1"));
    });
  });
});
