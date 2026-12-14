import { err, ok } from "@nanite/lib";
import type { SearchRequest } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createInMemorySearch } from "./inMemorySearch";
import {
  bread,
  breadCollection,
  breadCorpus,
  collection,
  inOne,
  settled,
  signal,
  wine,
} from "./testPassages";

const breadRequest = inOne("bread");
const breadRef = { collectionId: "one", id: "bread" };
const wineRef = { collectionId: "one", id: "wine" };

/** The whole Passage `passage` of the Collection `one`, as the search answers it. */
const answered = (passage: typeof bread) =>
  ok(
    expect.objectContaining({
      ref: { collectionId: "one", id: passage.id },
      title: passage.title,
      text: passage.text,
    }),
  );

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
          collections: [breadCollection],
          failing: kind,
        });

        await expect(
          search.search(breadRequest, signal()),
        ).resolves.toStrictEqual(failure);
        await expect(search.passage(breadRef, signal())).resolves.toStrictEqual(
          failure,
        );
      },
    );

    it("fails from fail(kind), and answers again after succeed()", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });
      const request = inOne("wine");

      search.fail("unavailable");
      await expect(search.search(request, signal())).resolves.toStrictEqual(
        unavailable,
      );
      search.fail("rejected");
      await expect(search.passage(wineRef, signal())).resolves.toStrictEqual(
        rejected,
      );

      search.succeed();

      await expect(search.search(request, signal())).resolves.toMatchObject({
        ok: true,
        value: { total: 1 },
      });
      await expect(search.passage(wineRef, signal())).resolves.toStrictEqual(
        answered(wine),
      );
    });
  });

  describe("holding", () => {
    it("answers no call until release(), then every waiting one", async () => {
      const search = createInMemorySearch({
        collections: [breadCollection],
        holding: true,
      });
      const found = search.search(breadRequest, signal());
      const opened = search.passage(breadRef, signal());

      expect(await settled(found)).toBe(false);
      expect(await settled(opened)).toBe(false);

      search.release();

      await expect(found).resolves.toMatchObject({
        ok: true,
        value: { total: breadCorpus.length },
      });
      await expect(opened).resolves.toStrictEqual(answered(bread));
    });

    it("holds calls made after hold(), until the next release()", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });
      search.hold();

      const held = search.passage(breadRef, signal());

      expect(await settled(held)).toBe(false);
      search.release();
      expect(await settled(held)).toBe(true);
      expect(await settled(search.passage(breadRef, signal()))).toBe(true);
    });

    it("answers what holds when it is released, not when it was called", async () => {
      const search = createInMemorySearch({
        collections: [breadCollection],
        holding: true,
      });
      const found = search.search(breadRequest, signal());

      search.fail("unavailable");
      search.release();

      await expect(found).resolves.toStrictEqual(unavailable);
    });
  });

  it("answers no sooner than delayMs", async () => {
    const search = createInMemorySearch({
      collections: [breadCollection],
      delayMs,
    });

    const found = search.search(breadRequest, signal());

    expect(await settled(found, wellBeforeDelay)).toBe(false);
    expect(await settled(found, wellAfterDelay)).toBe(true);
    await expect(found).resolves.toMatchObject({ ok: true });
  });

  describe("aborting", () => {
    it("answers aborted at once when the signal has already aborted", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });
      const controller = new AbortController();
      controller.abort();

      await expect(
        search.search(breadRequest, controller.signal),
      ).resolves.toStrictEqual(abortedAnswer);
      await expect(
        search.passage(breadRef, controller.signal),
      ).resolves.toStrictEqual(abortedAnswer);
    });

    it("answers a held call aborted at once, and keeps holding the others", async () => {
      const search = createInMemorySearch({
        collections: [breadCollection],
        holding: true,
      });
      const controller = new AbortController();
      const abandoned = search.search(breadRequest, controller.signal);
      const other = search.passage(breadRef, signal());

      controller.abort();

      expect(await settled(abandoned)).toBe(true);
      await expect(abandoned).resolves.toStrictEqual(abortedAnswer);
      expect(await settled(other)).toBe(false);
      search.release();
      await expect(other).resolves.toStrictEqual(answered(bread));
    });

    it("answers a delayed call aborted at once, without waiting out the delay", async () => {
      const search = createInMemorySearch({
        collections: [breadCollection],
        delayMs: aMinute,
      });
      const controller = new AbortController();
      const abandoned = search.passage(breadRef, controller.signal);

      controller.abort();

      expect(await settled(abandoned)).toBe(true);
      await expect(abandoned).resolves.toStrictEqual(abortedAnswer);
    });
  });

  describe("requests", () => {
    it("records every search request in order, held and failed ones included", async () => {
      const search = createInMemorySearch({
        collections: [breadCollection],
        holding: true,
      });
      const second = {
        ...inOne(" wine ", {
          tradition: { kind: "choice", value: "Tradition 2" },
        }),
        cursor: "in-memory-page-9",
      };

      const held = search.search(breadRequest, signal());
      expect(search.requests).toStrictEqual([breadRequest]);
      search.fail("unavailable");
      search.release();
      await held;
      await search.search(second, signal());
      await search.passage(breadRef, signal());

      expect(search.requests).toStrictEqual([breadRequest, second]);
    });

    it("keeps its record when a caller changes a request or the list", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });
      const request = inOne("bread");
      await search.search(request, signal());

      // The types say readonly; a careless caller can still write.
      Object.assign(request, { query: "changed" });
      (search.requests as SearchRequest[]).length = 0;

      expect(search.requests).toStrictEqual([breadRequest]);
    });
  });

  it("keeps its Passages when a caller changes one it was given or answered", async () => {
    const given = [collection("one", [structuredClone(bread)])];
    const search = createInMemorySearch({ collections: given });
    const found = await search.search(breadRequest, signal());
    const opened = await search.passage(breadRef, signal());

    if (!(found.ok && opened.ok && opened.value)) {
      throw new Error("the first answers failed");
    }

    // The types say readonly; a careless caller can still write.
    Object.assign(found.value.passages[0] ?? {}, { title: "changed" });
    Object.assign(found.value.options, { one: {} });
    Object.assign(opened.value, { text: "changed" });
    Object.assign(given[0]?.passages[0] ?? {}, { author: "changed" });
    Object.assign(search.collections[0] ?? {}, { label: "changed" });

    await expect(search.passage(breadRef, signal())).resolves.toStrictEqual(
      answered(bread),
    );
    await expect(search.search(breadRequest, signal())).resolves.toMatchObject({
      ok: true,
      value: {
        passages: [{ title: bread.title }],
        options: { one: { author: [{ value: bread.author, count: 1 }] } },
      },
    });
    expect(search.collections[0]?.label).toBe("Label one");
  });
});
