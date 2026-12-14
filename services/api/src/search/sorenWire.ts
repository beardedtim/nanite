import { z } from "zod";

// Soren's answers, as far as nanite reads them (Soren's `soren/api/sources.py`
// holds the whole contract). Keys nanite does not read are dropped, so a field
// Soren adds never breaks nanite; a field nanite reads that is missing or of
// the wrong type fails the whole body, except in `GET /api/sources`, where one
// filter or source nanite cannot read is left out on its own.

// Soren's field names that are not camelCase, kept out of the object literals.
const sectionPath = "section_path";
const eraLabel = "era_label";
const traditionLabels = "tradition_labels";
const nextCursor = "next_cursor";

/** One value of a `fixed` choice filter. */
const sorenValueSchema = z.object({
  key: z.string().min(1),
  name: z.string(),
  /** For a tradition family, its tradition's key; absent otherwise. */
  parent: z.string().optional(),
});

const filterFields = {
  /** The key a search request and the facets use. */
  key: z.string().min(1),
  name: z.string(),
  description: z.string().optional(),
};

const finite = z.number().refine(Number.isFinite);

/** A filter of one of the kinds nanite knows. */
const sorenFilterSchema = z.discriminatedUnion("kind", [
  z.object({
    ...filterFields,
    kind: z.literal("choice"),
    /** `fixed` (listed in `values`) or `per-search` (only from a search's facets). */
    options: z.enum(["fixed", "per-search"]),
    values: z.array(sorenValueSchema).optional(),
  }),
  z.object({
    ...filterFields,
    kind: z.literal("range"),
    min: finite.optional(),
    max: finite.optional(),
    step: finite.positive().optional(),
  }),
  z.object({
    ...filterFields,
    kind: z.literal("text"),
    placeholder: z.string().optional(),
  }),
]);

/** One filter as nanite reads it, or `undefined` when it cannot be read. */
const lenientFilterSchema = z.unknown().transform((filter) => {
  const parsed = sorenFilterSchema.safeParse(filter);
  return parsed.success ? parsed.data : undefined;
});

const sorenSourceSchema = z.object({
  /** The source's key in a search request, in `facets` and in a hit's `source`. */
  key: z.string().min(1),
  name: z.string(),
  description: z.string(),
  filters: z.array(lenientFilterSchema),
});

/** Where a passage sits and who it is by: the fields a hit and a full passage share. */
const placedSchema = z.object({
  /** The passage's UUID, kept by `soren index` while its text and place are unchanged. */
  id: z.uuid(),
  /** `text`, or `note` for a footnote. */
  kind: z.string(),
  /** The book. */
  title: z.string(),
  /** The passage's own name, such as a chapter's or a verse's, or empty. */
  label: z.string(),
  [sectionPath]: z.array(z.string()),
  /** Who the book is shown as by. */
  by: z.string(),
  /** The author's era, or `null` when unknown. */
  [eraLabel]: z.string().nullable(),
  /** The author's traditions, each with its families: `["Protestant (Anglican)"]`. */
  [traditionLabels]: z.array(z.string()),
  /** Where it sits, as text: `Confessions › Book I › Chapter 1` or `John 3:16 (CEB)`. */
  where: z.string(),
});

/** One hit of `POST /api/search`. */
const hitSchema = placedSchema.extend({
  /** The source key of the request (`bible`, not the stored `biblegateway`). */
  source: z.string(),
  /** HTML: the matched words in `<b>…</b>`, the rest escaped. */
  snippet: z.string(),
});

/** One value of a facet: its key, its readable name and how many matches have it. */
const facetSchema = z.object({
  key: z.string(),
  name: z.string(),
  count: z.int().min(0),
  parent: z.string().optional(),
});

/**
 * Soren's answer to `GET /api/sources`. A source or filter nanite cannot read
 * (such as a filter of a kind it does not know) is left out on its own.
 */
export const sorenSourcesSchema = z.object({
  sources: z.array(
    z.unknown().transform((source) => {
      const parsed = sorenSourceSchema.safeParse(source);
      return parsed.success ? parsed.data : undefined;
    }),
  ),
});

/** Soren's answer to `POST /api/search`. */
export const sorenSearchSchema = z.object({
  /** Every match under the query and all the filters. */
  total: z.int().min(0),
  /** The next page's opaque cursor, or `null` on the last page. */
  [nextCursor]: z.string().min(1).nullable(),
  hits: z.array(hitSchema),
  /** By source, then by filter key. (`null` only when a request asks for none, as nanite never does.) */
  facets: z.record(z.string(), z.record(z.string(), z.array(facetSchema))),
});

/** Soren's answer to `GET /api/passages/{id}`. */
export const sorenPassageSchema = placedSchema.extend({
  /** The whole passage, as plain text (not escaped). */
  text: z.string(),
});

/** Soren's error body on `POST /api/search`. */
export const sorenErrorSchema = z.object({
  error: z.object({ code: z.string() }),
});

export type SorenSource = z.infer<typeof sorenSourceSchema>;
export type SorenFilter = z.infer<typeof sorenFilterSchema>;
export type SorenSearch = z.infer<typeof sorenSearchSchema>;
export type SorenHit = z.infer<typeof hitSchema>;
export type SorenFacet = z.infer<typeof facetSchema>;
export type SorenPassage = z.infer<typeof sorenPassageSchema>;
export type SorenPlaced = z.infer<typeof placedSchema>;
/** The codes of Soren's 422s on `POST /api/search` that nanite tells apart. */
export type SorenRefusalCode =
  | "empty_query"
  | "unknown_source"
  | "unknown_filter"
  | "invalid_value"
  | "invalid_cursor";
