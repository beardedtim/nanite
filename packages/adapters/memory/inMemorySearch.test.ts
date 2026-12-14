import { err, ok } from "@nanite/lib";
import type { SearchPage, SearchRequest } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { fathersCorpus } from "./fathersCorpus";
import { createInMemorySearch, type InMemorySearch } from "./inMemorySearch";
import {
  anyFilters,
  breadCorpus,
  ids,
  passage,
  signal,
  wine,
} from "./testPassages";

const defaultPageSize = 10;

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

/** Every page of `request`, following `next` until it is `null`. */
async function pages(
  search: InMemorySearch,
  request: SearchRequest,
): Promise<SearchPage[]> {
  const found = await page(search, request);
  return found.next === null
    ? [found]
    : [found, ...(await pages(search, { ...request, cursor: found.next }))];
}

describe("createInMemorySearch", () => {
  describe("matching", () => {
    it.each([
      ["title", { title: "Of Manna" }],
      ["author", { author: "Manna Writer" }],
      ["work", { work: "The Manna Book" }],
      ["summary", { summary: "On manna." }],
      ["text", { text: "They ate manna." }],
    ] as const)("finds a word in the %s, in any case", async (_, fields) => {
      const search = createInMemorySearch({
        // Every other field names the ID, so only the field under test says manna.
        passages: [passage("plain"), passage("found", fields)],
      });

      const found = await page(search, { query: "MaNnA", filters: anyFilters });

      expect(ids(found)).toStrictEqual(["found"]);
    });

    it("needs every word of the query, in any order and any field", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });

      const found = await page(search, {
        query: "wine bread",
        filters: anyFilters,
      });

      expect(ids(found)).toStrictEqual(["wine"]);
    });

    it("trims the query and splits it on any whitespace", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });

      const found = await page(search, {
        query: "  desert \t bread \n",
        filters: anyFilters,
      });

      expect(ids(found)).toStrictEqual(["desert"]);
    });

    it("keeps corpus order, and lists summaries without text or source", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });

      const found = await page(search, { query: "bread", filters: anyFilters });

      expect(found.passages).toStrictEqual(
        breadCorpus.map(
          ({ text: _text, source: _source, ...summary }) => summary,
        ),
      );
    });

    it("answers no Passages, and no facets, when nothing matches", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });

      const found = await page(search, {
        query: "locusts",
        filters: anyFilters,
      });

      expect(found).toStrictEqual({
        passages: [],
        total: 0,
        next: null,
        facets: { types: [], authors: [], eras: [], traditions: [] },
      });
    });
  });

  describe("paging", () => {
    const five = ["1", "2", "3", "4", "5"].map((id) => passage(id));
    const request = { query: "text", filters: anyFilters };

    it("answers pageSize Passages at a time, until next is null", async () => {
      const search = createInMemorySearch({ passages: five, pageSize: 2 });

      const found = await pages(search, request);

      expect(found.map(ids)).toStrictEqual([["1", "2"], ["3", "4"], ["5"]]);
      expect(found.map((each) => each.total)).toStrictEqual(
        found.map(() => five.length),
      );
      expect(found.map((each) => each.next === null)).toStrictEqual([
        false,
        false,
        true,
      ]);
    });

    it("answers next null when every match fits on the first page", async () => {
      const search = createInMemorySearch({
        passages: five,
        pageSize: five.length,
      });

      const found = await page(search, request);

      expect(found.next).toBeNull();
      expect(found.passages).toHaveLength(five.length);
    });

    it("pages god through the Fathers 10 at a time by default", async () => {
      const search = createInMemorySearch();

      const [first, ...rest] = await pages(search, {
        query: "god",
        filters: anyFilters,
      });

      expect(first?.passages).toHaveLength(defaultPageSize);
      expect(first?.total).toBeGreaterThan(defaultPageSize);
      expect(first?.next).not.toBeNull();
      expect(rest.length).toBeGreaterThan(0);
      const seen = [first, ...rest].flatMap((each) => (each ? ids(each) : []));
      expect(new Set(seen).size).toBe(first?.total);
    });

    it.each([
      ["a made-up cursor", "in-memory-page-1x"],
      ["an empty cursor", ""],
    ])("rejects %s", async (_, cursor) => {
      const search = createInMemorySearch({ passages: five, pageSize: 2 });

      const answer = await search.search({ ...request, cursor }, signal());

      expect(answer).toStrictEqual(
        err({
          kind: "rejected",
          reason: "not a cursor this search made for this query and Filters",
        }),
      );
    });

    it("rejects a cursor another in-memory search made, that this one did not", async () => {
      const other = createInMemorySearch({ passages: five, pageSize: 2 });
      const search = createInMemorySearch({ passages: five, pageSize: 2 });
      const { next } = await page(other, request);

      const answer = await search.search(
        { ...request, cursor: next ?? "" },
        signal(),
      );

      expect(answer).toMatchObject({ ok: false, error: { kind: "rejected" } });
    });

    it("rejects a cursor made for another query or other Filters", async () => {
      const search = createInMemorySearch({ passages: five, pageSize: 2 });
      const { next } = await page(search, request);
      const cursor = next ?? "";

      const otherQuery = await search.search(
        { query: "title", filters: anyFilters, cursor },
        signal(),
      );
      const otherFilters = await Promise.all(
        [
          { era: "Era 1" },
          { type: "writings" },
          { tradition: "Tradition 1" },
        ].map((changed) =>
          search.search(
            { ...request, filters: { ...anyFilters, ...changed }, cursor },
            signal(),
          ),
        ),
      );

      expect([otherQuery, ...otherFilters]).toMatchObject([
        { ok: false, error: { kind: "rejected" } },
        { ok: false, error: { kind: "rejected" } },
        { ok: false, error: { kind: "rejected" } },
        { ok: false, error: { kind: "rejected" } },
      ]);
    });
  });

  describe("passage", () => {
    it("answers the whole Passage for its ID", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });

      await expect(search.passage("wine", signal())).resolves.toStrictEqual(
        ok(wine),
      );
    });

    it("answers undefined for an unknown ID", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });

      await expect(search.passage("manna", signal())).resolves.toStrictEqual(
        ok(undefined),
      );
    });

    it("searches the Fathers by default", async () => {
      const search = createInMemorySearch();
      const [first] = fathersCorpus;

      await expect(
        search.passage(first?.id ?? "", signal()),
      ).resolves.toStrictEqual(ok(first));
    });
  });
});
