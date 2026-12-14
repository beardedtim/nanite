import { z } from "zod";

// An empty Filter is the same as none: it is not set.
function unsetWhenEmpty<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (value === "" ? undefined : value),
    schema.optional(),
  );
}

/**
 * The query of `GET /v0/search`. `q` is trimmed and never blank; the cursor is
 * the next page's offset, as 1 to 6 digits.
 */
export const searchQuerySchema = z.object({
  q: z.string().trim().min(1),
  type: unsetWhenEmpty(z.enum(["writings", "bible"])),
  author: unsetWhenEmpty(z.string()),
  era: unsetWhenEmpty(z.string()),
  tradition: unsetWhenEmpty(z.string()),
  cursor: z
    .string()
    .regex(/^\d{1,6}$/u)
    .optional(),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;

/**
 * A Passage ID as Soren gives them: a UUID, in either case. Soren keeps it while
 * the passage's text and place are unchanged.
 */
export const passageIdSchema = z.uuid();

/** One value a Filter can take: what Soren filters by, what the User reads, and how many match. */
export interface FacetOption {
  readonly value: string;
  readonly label: string;
  /** How many matches have it, or `null` when not counted. */
  readonly count: number | null;
}

/** One Passage as a search lists it. */
export interface PassageSummary {
  readonly id: string;
  readonly title: string;
  readonly author: string;
  readonly work: string;
  /** The era's label, or `null` when Soren does not know it. */
  readonly era: string | null;
  /** The author's traditions, each with its families; empty when unknown. */
  readonly traditions: readonly string[];
  /** Plain text. */
  readonly summary: string;
}

/** One Passage in full. */
export interface Passage extends PassageSummary {
  /** The whole passage, as Soren sends it. */
  readonly text: string;
  /** Where it sits, as text. */
  readonly source: string;
}

/** The body of a 200 from `GET /v0/search`. */
export interface SearchPage {
  readonly passages: readonly PassageSummary[];
  readonly total: number;
  /** The cursor of the next page, or `null` on the last. */
  readonly next: string | null;
  readonly facets: {
    readonly types: readonly FacetOption[];
    readonly authors: readonly FacetOption[];
    readonly eras: readonly FacetOption[];
    readonly traditions: readonly FacetOption[];
  };
}
