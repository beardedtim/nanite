import { err } from "@nanite/lib";
import { describe, expect, it } from "vitest";
import { createInMemorySearch } from "./inMemorySearch";
import {
  collection,
  ids,
  inOne,
  page,
  pages,
  passage,
  refs,
  signal,
} from "./testPassages";

const defaultPageSize = 10;

describe("createInMemorySearch", () => {
  describe("paging", () => {
    const fiveIds = ["1", "2", "3", "4", "5"];
    const five = collection(
      "one",
      fiveIds.map((id) => passage(id)),
    );
    const request = inOne("text");

    it("answers pageSize Passages at a time, until next is null", async () => {
      const search = createInMemorySearch({
        collections: [five],
        pageSize: 2,
      });

      const found = await pages(search, request);

      expect(found.map(ids)).toStrictEqual([["1", "2"], ["3", "4"], ["5"]]);
      expect(found.map((each) => each.total)).toStrictEqual(
        found.map(() => fiveIds.length),
      );
      expect(found.map((each) => each.next === null)).toStrictEqual([
        false,
        false,
        true,
      ]);
    });

    it("answers next null when every match fits on the first page", async () => {
      const search = createInMemorySearch({
        collections: [five],
        pageSize: fiveIds.length,
      });

      const found = await page(search, request);

      expect(found.next).toBeNull();
      expect(found.passages).toHaveLength(fiveIds.length);
    });

    it("pages god through both Collections 10 at a time by default", async () => {
      const search = createInMemorySearch();

      const [first, ...rest] = await pages(search, {
        query: "god",
        collections: search.collections.map(({ id }) => ({
          collectionId: id,
          filters: {},
        })),
      });

      expect(first?.passages).toHaveLength(defaultPageSize);
      expect(first?.total).toBeGreaterThan(defaultPageSize);
      expect(rest.length).toBeGreaterThan(0);
      const seen = [first, ...rest].flatMap((each) => (each ? refs(each) : []));
      expect(new Set(seen).size).toBe(first?.total);
      expect(new Set(seen.map((each) => each.split("/")[0]))).toStrictEqual(
        new Set(["fathers", "desert"]),
      );
    });

    it.each([
      ["a made-up cursor", "in-memory-page-1x"],
      ["an empty cursor", ""],
    ])("rejects %s", async (_, cursor) => {
      const search = createInMemorySearch({
        collections: [five],
        pageSize: 2,
      });

      const answer = await search.search({ ...request, cursor }, signal());

      expect(answer).toStrictEqual(
        err({
          kind: "rejected",
          reason: "not a cursor this search made for this Search",
        }),
      );
    });

    it("rejects a cursor another in-memory search made, that this one did not", async () => {
      const other = createInMemorySearch({ collections: [five], pageSize: 2 });
      const search = createInMemorySearch({
        collections: [five],
        pageSize: 2,
      });
      const { next } = await page(other, request);

      const answer = await search.search(
        { ...request, cursor: next ?? "" },
        signal(),
      );

      expect(answer).toMatchObject({ ok: false, error: { kind: "rejected" } });
    });

    it("rejects a cursor made for another query, other Collections or other Filters", async () => {
      const search = createInMemorySearch({
        collections: [five, collection("two", [passage("6")])],
        pageSize: 2,
      });
      const { next } = await page(search, request);
      const cursor = next ?? "";

      const answers = await Promise.all(
        [
          inOne("title"),
          {
            ...request,
            collections: [
              ...request.collections,
              { collectionId: "two", filters: {} },
            ],
          },
          inOne("text", { era: { kind: "choice", value: "Era 1" } }),
          inOne("text", { year: { kind: "range", from: 1, to: null } }),
        ].map((changed) => search.search({ ...changed, cursor }, signal())),
      );

      expect(answers).toMatchObject(
        answers.map(() => ({ ok: false, error: { kind: "rejected" } })),
      );
    });

    it("takes its cursor back whatever order the Filters' keys come in", async () => {
      const search = createInMemorySearch({
        collections: [five],
        pageSize: 2,
      });
      const era = { kind: "choice", value: "Era 1" } as const;
      const work = { kind: "text", value: "work" } as const;
      const { next } = await page(search, inOne("text", { era, work }));

      const answer = await search.search(
        { ...inOne("text", { work, era }), cursor: next ?? "" },
        signal(),
      );

      expect(answer).toMatchObject({
        ok: true,
        value: { total: fiveIds.length },
      });
    });
  });
});
