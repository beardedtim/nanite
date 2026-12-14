import type {
  Collection,
  PassageSummary,
  SearchOptions,
} from "@nanite/use-cases";

// Soren's answers in its own shape (Soren's `src/soren/api/sources.py`), only
// the fields the API reads, and what the API makes of them.

const ok = 200;

// Soren's field name that is not camelCase, kept out of the object literals.
const sectionPath = "section_path";

export const eraLabel = "era_label";
export const traditionLabels = "tradition_labels";
export const nextCursor = "next_cursor";

/** The text of `sorenPassage`, and so of the Passage the API makes of it. */
export const passageText =
  "Great art thou, O Lord, and greatly to be praised; great is thy power, and of thy wisdom there is no number.";

/** A response with `body` as JSON. */
export function json(body: unknown, status = ok): Response {
  return Response.json(body, { status });
}

/** Passage IDs as Soren gives them: UUIDs (version 5, lowercase). */
export const passageIds = {
  confessions: "ff51d0b4-42a3-5686-b955-ea77a043e2a3",
  verse: "4d61930e-18b5-5c19-9f8a-53f8d837810b",
  missing: "eb814fca-32f0-5204-8941-6fe23b2c607c",
} as const;

/** Soren's answer to `GET /api/sources`: CCEL with an author and a tradition Filter, and the Bible. */
export function sorenSources(): Record<string, unknown> {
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
            options: "per-search",
          },
          {
            key: "tradition",
            name: "Tradition",
            kind: "choice",
            description: "Editorial sections are left out.",
            options: "fixed",
            values: [
              { key: "protestant", name: "Protestant" },
              { key: "anglican", name: "Anglican", parent: "protestant" },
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
            options: "per-search",
          },
        ],
      },
    ],
  };
}

/** The Collections the API makes of `sorenSources()`. */
export const collections: readonly Collection[] = [
  {
    id: "ccel",
    label: "Christian Classics Ethereal Library",
    description: "The Church Fathers and later Christian writers.",
    filters: [
      { kind: "choice", key: "author", label: "Author" },
      {
        kind: "choice",
        key: "tradition",
        label: "Tradition",
        description: "Editorial sections are left out.",
        options: [
          { value: "protestant", label: "Protestant", count: null },
          {
            value: "anglican",
            label: "Anglican",
            count: null,
            parent: "protestant",
          },
        ],
      },
    ],
  },
  {
    id: "bible",
    label: "Bible translations",
    description: "CEB, NET, NIV and NRSVUE, one passage per verse.",
    filters: [{ kind: "choice", key: "translation", label: "Translation" }],
  },
];

/** One hit of Soren's `POST /api/search`, unless `fields` change it. */
export function sorenHit(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    id: passageIds.confessions,
    source: "ccel",
    kind: "text",
    title: "Confessions",
    label: "Chapter 1",
    [sectionPath]: ["Book I", "Chapter 1"],
    by: "Augustine of Hippo",
    [eraLabel]: "Nicene and Post-Nicene (325–451)",
    [traditionLabels]: ["Early church"],
    where: "Confessions › Book I › Chapter 1",
    snippet: "Great art thou, O Lord, and <b>greatly</b> to be praised",
    ...fields,
  };
}

/** Soren's answer to `POST /api/search`, with `hits` and CCEL's facets. */
export function sorenSearch(
  hits: readonly Record<string, unknown>[],
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  return {
    total: hits.length,
    [nextCursor]: null,
    hits,
    facets: {
      ccel: {
        author: [{ key: "augustine", name: "Augustine of Hippo", count: 12 }],
        tradition: [
          { key: "protestant", name: "Protestant", count: 3 },
          { key: "anglican", name: "Anglican", count: 2, parent: "protestant" },
        ],
      },
    },
    ...fields,
  };
}

/** Soren's answer to `GET /api/passages/{id}`, unless `fields` change it. */
export function sorenPassage(
  fields: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> {
  const { snippet: _snippet, ...placed } = sorenHit();
  return { ...placed, text: passageText, ...fields };
}

/** The options the API makes of `sorenSearch`'s facets. */
export const searchOptions: SearchOptions = {
  ccel: {
    author: [{ value: "augustine", label: "Augustine of Hippo", count: 12 }],
    tradition: [
      { value: "protestant", label: "Protestant", count: 3 },
      { value: "anglican", label: "Anglican", count: 2, parent: "protestant" },
    ],
  },
};

/** The Passage the API makes of `sorenHit()`, as a search lists it. */
export const confessions: PassageSummary = {
  ref: { collectionId: "ccel", id: passageIds.confessions },
  title: "Chapter 1",
  summary: "Great art thou, O Lord, and greatly to be praised",
  details: [
    { label: "By", value: "Augustine of Hippo" },
    { label: "Work", value: "Confessions" },
    { label: "Era", value: "Nicene and Post-Nicene (325–451)" },
    { label: "Tradition", value: "Early church" },
  ],
};
