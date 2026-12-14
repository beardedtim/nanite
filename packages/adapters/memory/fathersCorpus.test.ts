import { describe, expect, it } from "vitest";
import { inMemoryCollections } from "./fathersCorpus";
import { createInMemorySearch } from "./inMemorySearch";
import { signal } from "./testPassages";

/** Every corpus Passage, in every Collection. */
const fathersCorpus = inMemoryCollections.flatMap(
  (collection) => collection.passages,
);

// The corpus rules, from the plan: enough Passages, authors, traditions and Desert
// Fathers to make the Filters worth having, and queries that show each state.
const minPassages = 24;
const minAuthors = 10;
const minTraditions = 3;
const minDesertPassages = 4;
const pageSize = 10;
const minPrayer = 3;
const firstYear = 1;
const lastYear = 451;
const schaffSource = /^(?<series>ANF|NPNF1|NPNF2) vol\. \d+, /u;

const eras = [
  "Apostolic Fathers (to c. 150)",
  "Ante-Nicene (c. 150–325)",
  "Nicene and Post-Nicene (325–451)",
];

const traditions = ["Latin", "Greek", "Syriac", "Desert monastic"];

/** How many Passages of the corpus the in-memory search finds for `query`. */
async function matchesFor(query: string): Promise<number> {
  const page = await createInMemorySearch().search(
    {
      query,
      collections: inMemoryCollections.map(({ id }) => ({
        collectionId: id,
        filters: {},
      })),
    },
    signal(),
  );
  if (!page.ok) {
    throw new Error(`searching for ${query} failed`);
  }
  return page.value.total;
}

describe("fathersCorpus", () => {
  it("holds at least 24 Passages with distinct IDs", () => {
    expect(fathersCorpus.length).toBeGreaterThanOrEqual(minPassages);
    expect(new Set(fathersCorpus.map((passage) => passage.id)).size).toBe(
      fathersCorpus.length,
    );
  });

  it("quotes at least 10 authors", () => {
    const authors = new Set(fathersCorpus.map((passage) => passage.author));

    expect(authors.size).toBeGreaterThanOrEqual(minAuthors);
  });

  it("places every Passage in one of the three eras, in their order", () => {
    const seen = fathersCorpus.map((passage) => passage.era);

    expect(eras).toEqual(expect.arrayContaining(seen));
    expect([...new Set(seen)]).toStrictEqual(eras);
  });

  it("gives every Passage one tradition, using at least three of the four, and no other", () => {
    const given = fathersCorpus.map((passage) => passage.traditions);
    const used = new Set(given.flat());

    expect(given.every((each) => each.length === 1)).toBe(true);
    expect(traditions).toEqual(expect.arrayContaining([...used]));
    expect(used.size).toBeGreaterThanOrEqual(minTraditions);
  });

  it("holds at least 4 Passages from the Desert Fathers' writings, in their own Collection", () => {
    const desert =
      inMemoryCollections.find(({ id }) => id === "desert")?.passages ?? [];

    expect(desert.length).toBeGreaterThanOrEqual(minDesertPassages);
    expect(
      desert.every((passage) => passage.traditions.includes("Desert monastic")),
    ).toBe(true);
  });

  it("dates every Passage to a year within the eras", () => {
    const years = fathersCorpus.map((passage) => passage.year ?? 0);

    expect(Math.min(...years)).toBeGreaterThanOrEqual(firstYear);
    expect(Math.max(...years)).toBeLessThanOrEqual(lastYear);
  });

  it("names a source, a summary and text for every Passage", () => {
    for (const passage of fathersCorpus) {
      expect(passage.source).toMatch(schaffSource);
      expect(passage.summary.trim()).not.toBe("");
      expect(passage.text.trim()).not.toBe("");
    }
  });

  it("matches more than 10 Passages for god, so Load more shows", async () => {
    expect(await matchesFor("god")).toBeGreaterThan(pageSize);
  });

  it("matches between 3 and 10 Passages for prayer, all on one page", async () => {
    const prayer = await matchesFor("prayer");

    expect(prayer).toBeGreaterThanOrEqual(minPrayer);
    expect(prayer).toBeLessThanOrEqual(pageSize);
  });

  it("matches at least one Passage for grace", async () => {
    expect(await matchesFor("grace")).toBeGreaterThanOrEqual(1);
  });
});
