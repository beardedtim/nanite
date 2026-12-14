import { z } from "zod";

// Soren's answers, as far as nanite reads them. Keys nanite does not read are
// dropped, so a field Soren adds never breaks nanite; a field nanite reads
// that is missing or of the wrong type fails the whole body.

// Soren's field names that are not camelCase, kept out of the object literals.
const sectionPath = "section_path";
const eraLabel = "era_label";
const traditionLabels = "tradition_labels";
const nextOffset = "next_offset";

/** One value of a facet: Soren's key, its readable name and how many matches have it. */
const facetSchema = z.object({
  key: z.string(),
  name: z.string(),
  count: z.int().min(0),
});

/** A tradition's facet value, with the families among the matches (absent when none). */
const traditionFacetSchema = facetSchema.extend({
  families: z.array(facetSchema).optional(),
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

/** One hit of `GET /api/search`. */
const hitSchema = placedSchema.extend({
  /** HTML: the matched words in `<b>…</b>`, the rest escaped. */
  snippet: z.string(),
});

/** Soren's answer to `GET /api/search`. */
export const sorenSearchSchema = z.object({
  /** Every match under the query and all the filters. */
  total: z.int().min(0),
  /** The next page's offset, or `null` on the last page. */
  [nextOffset]: z.int().min(0).nullable(),
  hits: z.array(hitSchema),
  /** Counted over the query, ignoring the author, era and tradition filters. */
  facets: z.object({
    authors: z.array(facetSchema),
    eras: z.array(facetSchema),
    traditions: z.array(traditionFacetSchema),
  }),
});

/** Soren's answer to `GET /api/passages/{id}`. */
export const sorenPassageSchema = placedSchema.extend({
  /** The whole passage, as plain text (not escaped). */
  text: z.string(),
});

export type SorenSearch = z.infer<typeof sorenSearchSchema>;
export type SorenHit = z.infer<typeof hitSchema>;
export type SorenPassage = z.infer<typeof sorenPassageSchema>;
export type SorenPlaced = z.infer<typeof placedSchema>;
export type SorenFacet = z.infer<typeof facetSchema>;
export type SorenTraditionFacet = z.infer<typeof traditionFacetSchema>;
