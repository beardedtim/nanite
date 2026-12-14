import { err, ok } from "@nanite/lib";
import type { SearchRequest } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createInMemorySearch } from "./inMemorySearch";
import {
  anyFilters,
  bread,
  breadCorpus,
  settled,
  signal,
  wine,
} from "./testPassages";

const breadRequest: SearchRequest = { query: "bread", filters: anyFilters };

const told = "search failed (in-memory search told to fail)";
const unavailable = err({ kind: "unavailable", detail: told });
const rejected = err({ kind: "rejected", reason: told });
const abortedAnswer = err({ kind: "unavailable", detail: "aborted" });

const delayMs = 200;
const wellBeforeDelay = 20;
const wellAfterDelay = 400;
const aMinute = 60_000;

describe("createInMemorySearch controls", () => {
  describe("failing", () => {
    it.each([
      ["unavailable", unavailable],
      ["rejected", rejected],
    ] as const)(
      "answers %s to every call while failing",
      async (kind, failure) => {
        const search = createInMemorySearch({
          passages: breadCorpus,
          failing: kind,
        });

        await expect(
          search.search(breadRequest, signal()),
        ).resolves.toStrictEqual(failure);
        await expect(search.passage("bread", signal())).resolves.toStrictEqual(
          failure,
        );
      },
    );

    it("fails from fail(kind), and answers again after succeed()", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });
      const request = { query: "wine", filters: anyFilters };

      search.fail("unavailable");
      await expect(search.search(request, signal())).resolves.toStrictEqual(
        unavailable,
      );
      search.fail("rejected");
      await expect(search.passage("wine", signal())).resolves.toStrictEqual(
        rejected,
      );

      search.succeed();

      await expect(search.search(request, signal())).resolves.toMatchObject({
        ok: true,
        value: { total: 1 },
      });
      await expect(search.passage("wine", signal())).resolves.toStrictEqual(
        ok(wine),
      );
    });
  });

  describe("holding", () => {
    it("answers no call until release(), then every waiting one", async () => {
      const search = createInMemorySearch({
        passages: breadCorpus,
        holding: true,
      });
      const found = search.search(breadRequest, signal());
      const opened = search.passage("bread", signal());

      expect(await settled(found)).toBe(false);
      expect(await settled(opened)).toBe(false);

      search.release();

      await expect(found).resolves.toMatchObject({
        ok: true,
        value: { total: breadCorpus.length },
      });
      await expect(opened).resolves.toStrictEqual(ok(bread));
    });

    it("holds calls made after hold(), until the next release()", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });
      search.hold();

      const held = search.passage("bread", signal());

      expect(await settled(held)).toBe(false);
      search.release();
      expect(await settled(held)).toBe(true);
      expect(await settled(search.passage("bread", signal()))).toBe(true);
    });

    it("answers what holds when it is released, not when it was called", async () => {
      const search = createInMemorySearch({
        passages: breadCorpus,
        holding: true,
      });
      const found = search.search(breadRequest, signal());

      search.fail("unavailable");
      search.release();

      await expect(found).resolves.toStrictEqual(unavailable);
    });
  });

  it("answers no sooner than delayMs", async () => {
    const search = createInMemorySearch({ passages: breadCorpus, delayMs });

    const found = search.search(breadRequest, signal());

    expect(await settled(found, wellBeforeDelay)).toBe(false);
    expect(await settled(found, wellAfterDelay)).toBe(true);
    await expect(found).resolves.toMatchObject({ ok: true });
  });

  describe("aborting", () => {
    it("answers aborted at once when the signal has already aborted", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });
      const controller = new AbortController();
      controller.abort();

      await expect(
        search.search(breadRequest, controller.signal),
      ).resolves.toStrictEqual(abortedAnswer);
      await expect(
        search.passage("bread", controller.signal),
      ).resolves.toStrictEqual(abortedAnswer);
    });

    it("answers a held call aborted at once, and keeps holding the others", async () => {
      const search = createInMemorySearch({
        passages: breadCorpus,
        holding: true,
      });
      const controller = new AbortController();
      const abandoned = search.search(breadRequest, controller.signal);
      const other = search.passage("bread", signal());

      controller.abort();

      expect(await settled(abandoned)).toBe(true);
      await expect(abandoned).resolves.toStrictEqual(abortedAnswer);
      expect(await settled(other)).toBe(false);
      search.release();
      await expect(other).resolves.toStrictEqual(ok(bread));
    });

    it("answers a delayed call aborted at once, without waiting out the delay", async () => {
      const search = createInMemorySearch({
        passages: breadCorpus,
        delayMs: aMinute,
      });
      const controller = new AbortController();
      const abandoned = search.passage("bread", controller.signal);

      controller.abort();

      expect(await settled(abandoned)).toBe(true);
      await expect(abandoned).resolves.toStrictEqual(abortedAnswer);
    });
  });

  describe("requests", () => {
    it("records every search request in order, held and failed ones included", async () => {
      const search = createInMemorySearch({
        passages: breadCorpus,
        holding: true,
      });
      const second = {
        query: " wine ",
        filters: { ...anyFilters, tradition: "Tradition 2" },
        cursor: "in-memory-page-9",
      };

      const held = search.search(breadRequest, signal());
      expect(search.requests).toStrictEqual([breadRequest]);
      search.fail("unavailable");
      search.release();
      await held;
      await search.search(second, signal());
      await search.passage("bread", signal());

      expect(search.requests).toStrictEqual([breadRequest, second]);
    });

    it("keeps its record when a caller changes a request or the list", async () => {
      const search = createInMemorySearch({ passages: breadCorpus });
      const request = { query: "bread", filters: { ...anyFilters } };
      await search.search(request, signal());

      // The types say readonly; a careless caller can still write.
      request.query = "changed";
      (search.requests as SearchRequest[]).length = 0;

      expect(search.requests).toStrictEqual([breadRequest]);
    });
  });

  it("keeps its Passages when a caller changes one it was given or answered", async () => {
    const given = [structuredClone(bread)];
    const search = createInMemorySearch({ passages: given });
    const found = await search.search(breadRequest, signal());
    const opened = await search.passage("bread", signal());

    if (!(found.ok && opened.ok && opened.value)) {
      throw new Error("the first answers failed");
    }

    // The types say readonly; a careless caller can still write.
    Object.assign(found.value.passages[0] ?? {}, { title: "changed" });
    (found.value.facets.authors as unknown[]).length = 0;
    Object.assign(opened.value, { text: "changed" });
    Object.assign(given[0] ?? {}, { author: "changed" });

    await expect(search.passage("bread", signal())).resolves.toStrictEqual(
      ok(bread),
    );
    await expect(search.search(breadRequest, signal())).resolves.toMatchObject({
      ok: true,
      value: {
        passages: [{ title: bread.title }],
        facets: { authors: [{ value: bread.author, label: bread.author }] },
      },
    });
  });
});
