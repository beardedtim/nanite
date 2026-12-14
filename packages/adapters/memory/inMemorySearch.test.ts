import { ok } from "@nanite/lib";
import { describe, expect, it } from "vitest";
import { fathersCorpus } from "./fathersCorpus";
import { createInMemorySearch } from "./inMemorySearch";
import {
  breadCollection,
  collection,
  ids,
  inOne,
  page,
  passage,
  signal,
  twoCollections,
} from "./testPassages";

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
        collections: [
          collection("one", [passage("plain"), passage("found", fields)]),
        ],
      });

      const found = await page(search, inOne("MaNnA"));

      expect(ids(found)).toStrictEqual(["found"]);
    });

    it("needs every word of the query, in any order and any field", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });

      const found = await page(search, inOne("wine bread"));

      expect(ids(found)).toStrictEqual(["wine"]);
    });

    it("trims the query and splits it on any whitespace", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });

      const found = await page(search, inOne("  desert \t bread \n"));

      expect(ids(found)).toStrictEqual(["desert"]);
    });

    it("lists the Passages that say the words most often first, ties in corpus order", async () => {
      const search = createInMemorySearch({ collections: twoCollections });

      const found = await page(search, {
        query: "manna",
        collections: [{ collectionId: "one", filters: {} }],
      });

      expect(ids(found)).toStrictEqual(["thrice", "once"]);
    });

    it("lists every Passage, in corpus order, for a blank query", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });

      const found = await page(search, inOne("   "));

      expect(ids(found)).toStrictEqual(["bread", "wine", "desert"]);
    });

    it("lists summaries with their reference and details, without text or source", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });

      const found = await page(search, inOne("wine"));

      expect(found.passages).toStrictEqual([
        {
          ref: { collectionId: "one", id: "wine" },
          title: "Title wine",
          summary: "Summary wine",
          details: [
            { label: "By", value: "Author B" },
            { label: "Work", value: "Work wine" },
            { label: "Era", value: "Era 1" },
            { label: "Tradition", value: "Tradition 2" },
          ],
        },
      ]);
    });

    it("leaves out the details a Passage does not have, and joins its traditions", async () => {
      const search = createInMemorySearch({
        collections: [
          collection("one", [
            passage("verse", { author: null, work: null, era: null }),
            passage("both", { traditions: ["Greek", "Syriac"] }),
            passage("none", { traditions: [], era: "" }),
          ]),
        ],
      });

      const found = await page(search, inOne(""));

      expect(found.passages.map((each) => each.details)).toStrictEqual([
        [{ label: "Tradition", value: "Tradition 1" }],
        [
          { label: "By", value: "Author A" },
          { label: "Work", value: "Work both" },
          { label: "Era", value: "Era 1" },
          { label: "Tradition", value: "Greek, Syriac" },
        ],
        [
          { label: "By", value: "Author A" },
          { label: "Work", value: "Work none" },
        ],
      ]);
    });

    it("answers no Passages, and empty options, when nothing matches", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });

      const found = await page(search, inOne("locusts"));

      expect(found).toStrictEqual({
        passages: [],
        total: 0,
        next: null,
        options: { one: { author: [], era: [], tradition: [] } },
      });
    });
  });

  describe("passage", () => {
    it("answers the whole Passage for its reference", async () => {
      const search = createInMemorySearch({ collections: [breadCollection] });

      await expect(
        search.passage({ collectionId: "one", id: "wine" }, signal()),
      ).resolves.toStrictEqual(
        ok({
          ref: { collectionId: "one", id: "wine" },
          title: "Title wine",
          summary: "Summary wine",
          details: [
            { label: "By", value: "Author B" },
            { label: "Work", value: "Work wine" },
            { label: "Era", value: "Era 1" },
            { label: "Tradition", value: "Tradition 2" },
          ],
          text: "The bread and the WINE of the feast.",
          source: "Source wine",
        }),
      );
    });

    it.each([
      ["an unknown ID", { collectionId: "one", id: "manna" }],
      ["an unknown Collection", { collectionId: "two", id: "wine" }],
    ])("answers undefined for %s", async (_, ref) => {
      const search = createInMemorySearch({ collections: [breadCollection] });

      await expect(search.passage(ref, signal())).resolves.toStrictEqual(
        ok(undefined),
      );
    });

    it("serves the Fathers by default", async () => {
      const search = createInMemorySearch();

      const answers = await Promise.all(
        fathersCorpus.map((each) => search.passage(each.ref, signal())),
      );

      expect(answers).toStrictEqual(fathersCorpus.map((each) => ok(each)));
    });
  });
});
