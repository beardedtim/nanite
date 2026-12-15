// The fake Soren's corpus: its sources, Passages and authors, its
// `instructions`, and its four tools with their descriptions and input
// schemas, as Soren's MCP contract describes them. `sorenMcp.ts` serves them;
// `sorenMcpAnswers.ts` answers calls from them.
import type { Tool } from "@modelcontextprotocol/sdk/types.js";

// Soren's field names that are not camelCase, kept out of the object literals.
const nextId = "next_id";

/** The Passage after the Confessions' first chapter: `read_passage` names it as `next_id`. */
const confessionsNext = "63e53c41-ad89-5955-8ca1-cdf761697889";

/** The second page's offset, as Soren's cursor holds it. */
const secondPageOffset = 8;

const nicene = "Nicene and Post-Nicene (325–451)";

/** Each source's fixed choices: filter key → value keys and names. */
const eras = [
  { key: "ante-nicene", name: "Ante-Nicene (100–325)", passages: 210_000 },
  { key: "nicene", name: nicene, passages: 300_000 },
];
const traditions = [
  { key: "protestant", name: "Protestant", passages: 250_000 },
  { key: "anglican", name: "Anglican", passages: 90_000 },
  { key: "jewish", name: "Jewish", passages: 4000 },
];

function fixedChoiceSchema(source: FakeSource): Record<string, unknown> {
  return {
    type: "object",
    properties: {
      source: { const: source.key },
      filters: {
        type: "object",
        properties: Object.fromEntries(
          source.filters.map((filter) => [
            filter.key,
            filter.values === undefined
              ? { type: "string", minLength: 1, pattern: "\\S" }
              : { enum: filter.values.map(({ key }) => key) },
          ]),
        ),
        additionalProperties: false,
      },
    },
    required: ["source"],
    additionalProperties: false,
  };
}

/** Soren's name for the next page's cursor, not camelCase. */
export const nextCursor = "next_cursor";

/** The Passages the fake knows: the contract's example, and a Bible verse. */
export const fakeSorenPassages = {
  confessions: {
    collectionId: "ccel",
    id: "ff51d0b4-42a3-5686-b955-ea77a043e2a3",
    where: "Confessions › Book I › Chapter 1",
  },
  verse: {
    collectionId: "bible",
    id: "4d61930e-18b5-5c19-9f8a-53f8d837810b",
    where: "John 3:16 (CEB)",
  },
} as const;

/** A Passage ID no Passage has: `read_passage` answers `not_found`. */
export const missingPassageId = "eb814fca-32f0-5204-8941-6fe23b2c607c";

/** A query that matches nothing, in every source. */
export const nothingQuery = "xyzzy";

/** The cursor of the second page, as Soren makes it: URL-safe base64 of `{"v":1,"o":8}`. */
export const secondPage = Buffer.from(
  JSON.stringify({ v: 1, o: secondPageOffset }),
).toString("base64url");

export interface FakeSource {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly passages: number;
  /** Fixed choices list their values; a choice with no fixed list (`author`) has none. */
  readonly filters: readonly {
    readonly key: string;
    readonly name: string;
    readonly values?: readonly {
      key: string;
      name: string;
      passages: number;
    }[];
  }[];
  /** Its hit for any query but `nothingQuery`, and how many it matches. */
  readonly hit: Readonly<Record<string, unknown>>;
  readonly total: number;
  readonly facets: Readonly<Record<string, unknown>>;
}

export const sources: readonly FakeSource[] = [
  {
    key: "ccel",
    name: "Christian Classics Ethereal Library",
    description: "The Church Fathers and later Christian writers.",
    passages: 812_345,
    filters: [
      { key: "author", name: "Author" },
      { key: "era", name: "Era", values: eras },
      { key: "tradition", name: "Tradition", values: traditions },
    ],
    hit: {
      id: fakeSorenPassages.confessions.id,
      source: "ccel",
      where: fakeSorenPassages.confessions.where,
      by: "Augustine of Hippo",
      era: nicene,
      traditions: ["Catholic"],
      snippet:
        "Thou awakest us to delight in Thy praise; for Thou madest us for Thyself, and our heart is restless, until it repose in Thee.",
    },
    total: 214,
    facets: {
      author: [{ key: "augustine", name: "Augustine of Hippo", count: 41 }],
      era: [{ key: "nicene", name: nicene, count: 120 }],
    },
  },
  {
    key: "bible",
    name: "Bible translations",
    description: "CEB, NET, NIV and NRSVUE, one passage per verse.",
    passages: 124_000,
    filters: [{ key: "translation", name: "Translation" }],
    hit: {
      id: fakeSorenPassages.verse.id,
      source: "bible",
      where: fakeSorenPassages.verse.where,
      by: "Common English Bible",
      traditions: [],
      snippet:
        "God so loved the world that he gave his only Son, so that everyone who believes in him won’t perish but will have eternal life.",
    },
    total: 3,
    facets: {
      translation: [{ key: "ceb", name: "CEB", count: 3 }],
    },
  },
];

export const passages: Readonly<
  Record<string, Readonly<Record<string, unknown>>>
> = {
  [fakeSorenPassages.confessions.id]: {
    id: fakeSorenPassages.confessions.id,
    source: "ccel",
    where: fakeSorenPassages.confessions.where,
    by: "Augustine of Hippo",
    era: nicene,
    traditions: ["Catholic"],
    text: "Great art Thou, O Lord, and greatly to be praised; great is Thy power, and Thy wisdom infinite. …",
    [nextId]: confessionsNext,
  },
  [fakeSorenPassages.verse.id]: {
    id: fakeSorenPassages.verse.id,
    source: "bible",
    where: fakeSorenPassages.verse.where,
    by: "Common English Bible",
    traditions: [],
    text: "God so loved the world that he gave his only Son, so that everyone who believes in him won’t perish but will have eternal life.",
  },
};

export const authors = [
  {
    key: "augustine",
    name: "Augustine of Hippo",
    aliases: ["Aurelius Augustinus"],
    era: nicene,
    traditions: ["Catholic"],
    passages: 18_234,
  },
  {
    key: "athanasius",
    name: "Athanasius of Alexandria",
    aliases: [],
    era: nicene,
    traditions: ["Catholic", "Orthodox"],
    passages: 5120,
  },
];

/** Soren's `instructions`: the corpus, for a language model. */
export const fakeSorenInstructions = [
  "The library is a corpus of Christian writings and the texts around them, searchable passage by passage.",
  "Sources, by key: `ccel`, Christian Classics Ethereal Library (812,345 passages): the Church Fathers and later Christian writers. `bible`, Bible translations (124,000 passages): CEB, NET, NIV and NRSVUE, one passage per verse.",
  "Eras, the `era` filter's values: `ante-nicene` Ante-Nicene (100–325), `nicene` Nicene and Post-Nicene (325–451). Traditions, the `tradition` filter's values: `protestant` Protestant, `anglican` Anglican, `jewish` Jewish.",
  '`search_passages` is a BM25 keyword search: give it a few distinctive words an author would have written (`grace merit predestination`), not a question. `mode: "phrase"` finds exact wording.',
  "Author keys for the `author` filter come from `find_authors`; do not guess them.",
].join("\n\n");

/** The four tools, as Soren lists them. */
export const fakeSorenTools: readonly Tool[] = [
  {
    name: "search_passages",
    description:
      "Search the library's passages by keywords (BM25), in every source or the ones named, ranked as one query. Returns hits with their IDs, places and plain-text snippets.",
    inputSchema: {
      type: "object",
      properties: {
        // Soren's own: not blank, as JSON Schema reads a pattern.
        query: { type: "string", minLength: 1, pattern: "\\S" },
        sources: {
          type: "array",
          items: { anyOf: sources.map(fixedChoiceSchema) },
        },
        mode: { enum: ["any", "all", "phrase"], default: "any" },
        limit: { type: "integer", minimum: 1, maximum: 20, default: 8 },
        cursor: { type: "string" },
      },
      required: ["query"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      required: ["total", nextCursor, "hits", "facets"],
    },
  },
  {
    name: "read_passage",
    description:
      "Read one passage in full by its ID, from a search hit or another passage's previous_id or next_id.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", format: "uuid" } },
      required: ["id"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      required: ["id", "source", "where", "by", "traditions", "text"],
    },
  },
  {
    name: "find_authors",
    description:
      "Find author keys for the `author` filter by name or alias, most passages first.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        source: { enum: sources.map(({ key }) => key), default: "ccel" },
        era: { enum: eras.map(({ key }) => key) },
        tradition: { enum: traditions.map(({ key }) => key) },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", required: ["authors"] },
  },
  {
    name: "describe_corpus",
    description:
      "Describe the library in numbers: each source, its passages, and its filters' values.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    outputSchema: { type: "object", required: ["sources"] },
  },
];

/** A tool the contract does not name, for a test that it is not offered. */
export const extraTool: Tool = {
  name: "delete_passage",
  description: "Not in the contract.",
  inputSchema: { type: "object", properties: {} },
};
