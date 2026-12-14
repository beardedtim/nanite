// Soren's answers in its own shape (Soren's `src/soren/api/sources.py`), for
// the fake Soren and the tests that change them.

const ok = 200;
const perSearch = "per-search";

// Soren's field names that are not camelCase, kept out of the object literals.
const externalId = "external_id";
const authorId = "author_id";
const authorName = "author_name";
const collectionName = "collection_name";
const sectionPath = "section_path";
const unitKey = "unit_key";
const isNote = "is_note";
const eraLabel = "era_label";
const traditionLabels = "tradition_labels";
const nextCursor = "next_cursor";
const previousId = "previous_id";
const nextId = "next_id";

/** Passage IDs as Soren gives them: UUIDs (version 5, lowercase). */
export const passageIds = {
  confessions: "ff51d0b4-42a3-5686-b955-ea77a043e2a3",
  confessionsNext: "63e53c41-ad89-5955-8ca1-cdf761697889",
  note: "a4cf15e0-1534-5b81-b97d-50c6550b1ae4",
  verse: "4d61930e-18b5-5c19-9f8a-53f8d837810b",
  missing: "eb814fca-32f0-5204-8941-6fe23b2c607c",
} as const;

/** A response with `body` as JSON. */
export function json(body: unknown, status = ok): Response {
  return Response.json(body, { status });
}

/** Soren's cursor for the page at `offset`: URL-safe base64, unpadded, of `{"v":1,"o":offset}`. */
export function sorenCursor(offset: number): string {
  return Buffer.from(JSON.stringify({ v: 1, o: offset })).toString("base64url");
}

/** Soren's answer to `GET /api/sources`: its four sources, a few values each. */
export function sorenSources(): { sources: SourceAnswer[] } {
  const era = {
    key: "era",
    name: "Era",
    kind: "choice",
    options: "fixed",
    values: [
      { key: "ante-nicene", name: "Ante-Nicene (100–325)" },
      { key: "nicene", name: "Nicene and Post-Nicene (325–451)" },
    ],
  };
  return {
    sources: [
      {
        key: "ccel",
        name: "Christian Classics Ethereal Library",
        description: "The Church Fathers and later Christian writers.",
        filters: [
          {
            key: "author",
            name: "Author",
            kind: "choice",
            description:
              "Books credited to one person. Editorial sections (prefaces, introductions) are left out.",
            options: perSearch,
          },
          {
            ...era,
            description:
              "The era of the book's author, where known. Editorial sections are left out.",
          },
          {
            key: "tradition",
            name: "Tradition",
            kind: "choice",
            description:
              "The church tradition of the book's author, where known. Editorial sections are left out.",
            options: "fixed",
            values: [
              { key: "protestant", name: "Protestant" },
              { key: "anglican", name: "Anglican", parent: "protestant" },
              { key: "jewish", name: "Jewish" },
            ],
          },
        ],
      },
      {
        key: "bible",
        name: "Bible translations",
        description: "CEB, NET, NIV and NRSVUE, one passage per verse.",
        filters: [
          {
            key: "translation",
            name: "Translation",
            kind: "choice",
            options: perSearch,
          },
        ],
      },
      {
        key: "sefaria",
        name: "Sefaria",
        description:
          "The Talmuds, Mishnah, Tosefta, Midrash, Targums and Second Temple works.",
        filters: [
          {
            key: "collection",
            name: "Collection",
            kind: "choice",
            options: "fixed",
            values: [{ key: "mishnah", name: "Mishnah" }],
          },
          {
            ...era,
            description: "The era of the work, where its dating is settled.",
          },
        ],
      },
      {
        key: "pseudepigrapha",
        name: "Old Testament Pseudepigrapha",
        description:
          "Jewish and early Christian works outside the Bible, such as 1 Enoch and 2 Baruch.",
        filters: [
          {
            ...era,
            description: "The era of the work, where its dating is settled.",
          },
        ],
      },
    ],
  };
}

/** A hit of `POST /api/search`, from a CCEL book, unless `fields` change it. */
export function sorenHit(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    id: passageIds.confessions,
    source: "ccel",
    kind: "text",
    [externalId]: "augustine/confessions/1.1",
    title: "Confessions",
    [authorId]: "augustine",
    [authorName]: "Augustine of Hippo",
    credit: "single",
    era: "nicene",
    traditions: ["early"],
    collection: "augustine/confessions",
    [collectionName]: "Confessions",
    [sectionPath]: ["Book I", "Chapter 1"],
    [unitKey]: "1.1",
    ref: null,
    label: "Chapter 1",
    url: "https://ccel.org/ccel/augustine/confessions",
    editorial: false,
    score: 12.5,
    snippet: "Great art thou, O Lord, and <b>greatly</b> to be praised",
    where: "Confessions › Book I › Chapter 1",
    by: "Augustine of Hippo",
    [isNote]: false,
    [eraLabel]: "Nicene and Post-Nicene (325–451)",
    [traditionLabels]: ["Early church"],
    ...fields,
  };
}

/** Soren's answer to `POST /api/search`: one hit and CCEL's facets, unless `fields` change it. */
export function sorenSearch(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    total: 1,
    [nextCursor]: null,
    hits: [sorenHit()],
    facets: {
      ccel: {
        author: [{ key: "augustine", name: "Augustine of Hippo", count: 1 }],
        era: [
          { key: "nicene", name: "Nicene and Post-Nicene (325–451)", count: 1 },
        ],
        tradition: [{ key: "early", name: "Early church", count: 1 }],
      },
    },
    ...fields,
  };
}

/** Soren's answer to `GET /api/passages/{id}`, unless `fields` change it. */
export function sorenPassage(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  const { score: _score, snippet: _snippet, ...placed } = sorenHit();
  return {
    ...placed,
    seq: 0,
    text: "Great art thou, O Lord, and greatly to be praised; great is thy power, and of thy wisdom there is no number.",
    notes: [],
    [previousId]: null,
    [nextId]: passageIds.confessionsNext,
    ...fields,
  };
}

/** Whether Soren made `cursor`. */
export function isSorenCursor(cursor: string): boolean {
  try {
    const found: unknown = JSON.parse(
      Buffer.from(cursor, "base64url").toString(),
    );
    return (
      typeof found === "object" &&
      found !== null &&
      "v" in found &&
      found.v === 1 &&
      "o" in found &&
      Number.isInteger(found.o) &&
      sorenCursor(found.o as number) === cursor
    );
  } catch {
    return false;
  }
}

/** One source of `GET /api/sources`, as far as a test reads it. */
export interface SourceAnswer extends Record<string, unknown> {
  readonly key: string;
  readonly filters: readonly ({ readonly key: string } & Record<
    string,
    unknown
  >)[];
}
