import { z } from "zod";

// nanite's search wire: what the web app sends and reads. The API stands
// alone, so these mirror the web app's types rather than import them.

/** The longest query the API passes on, in characters. */
const longestQuery = 1000;
/** The longest choice or text value, in characters. */
const longestValue = 500;
/** The most Collections one search may name. */
const mostCollections = 50;
/** The most Filters one Collection may set. */
const mostFilters = 50;

/**
 * A cursor as Soren makes them: URL-safe base64 with no padding. Anything
 * else is not one the API passed on.
 */
const cursorPattern = /^[\w-]{1,512}$/u;

/** A non-blank piece of text, trimmed. */
const text = z.string().trim().min(1).max(longestValue);

const filterValueSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("choice"), value: text }),
  z
    .object({
      kind: z.literal("range"),
      from: z.number().refine(Number.isFinite).nullable(),
      to: z.number().refine(Number.isFinite).nullable(),
    })
    .refine(
      ({ from, to }) =>
        (from !== null || to !== null) &&
        (from === null || to === null || from <= to),
    ),
  z.object({ kind: z.literal("text"), value: text }),
]);

/**
 * The body of `POST /v0/search`: the words, the Collections to search, each
 * with its Filters by key, and the cursor of the page after the first. Each
 * Filter value carries its kind; a range has at least one end, `from` never
 * above `to`.
 */
export const searchBodySchema = z.object({
  query: z.string().trim().min(1).max(longestQuery),
  collections: z
    .array(
      z.object({
        collectionId: z.string().min(1),
        filters: z
          .record(z.string().min(1), filterValueSchema)
          .refine((filters) => Object.keys(filters).length <= mostFilters),
      }),
    )
    .min(1)
    .max(mostCollections),
  cursor: z.string().optional(),
});

/** Whether `cursor` has the shape of one Soren made. */
export function isCursor(cursor: string): boolean {
  return cursorPattern.test(cursor);
}

/**
 * A Passage ID as Soren gives them: a UUID, in either case. Soren keeps it while
 * the passage's text and place are unchanged.
 */
export const passageIdSchema = z.uuid();

export type SearchBody = z.infer<typeof searchBodySchema>;
export type FilterValue = z.infer<typeof filterValueSchema>;

/** One value a choice Filter can take: what Soren filters by, and what the User reads. */
export interface FacetOption {
  readonly value: string;
  readonly label: string;
  /** How many matches have it, or `null` when not counted. */
  readonly count: number | null;
  /** The value this one sits under (a tradition's family); absent when none. */
  readonly parent?: string;
}

/** A Filter a Collection offers, in Soren's kinds. Optional fields are absent, never `null`. */
export type FilterDefinition =
  | {
      readonly kind: "choice";
      readonly key: string;
      readonly label: string;
      readonly description?: string;
      /** Every value, for a choice whose values do not depend on the query. */
      readonly options?: readonly FacetOption[];
    }
  | {
      readonly kind: "range";
      readonly key: string;
      readonly label: string;
      readonly description?: string;
      readonly min?: number;
      readonly max?: number;
      readonly step?: number;
    }
  | {
      readonly kind: "text";
      readonly key: string;
      readonly label: string;
      readonly description?: string;
      readonly placeholder?: string;
    };

/** A body of Passages the User can search: one of Soren's sources. */
export interface Collection {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly filters: readonly FilterDefinition[];
}

/** Where a Passage is found: its Collection, and its ID there. */
export interface PassageRef {
  readonly collectionId: string;
  readonly id: string;
}

/** One Passage as a search lists it. */
export interface PassageSummary {
  readonly ref: PassageRef;
  readonly title: string;
  /** Plain text. */
  readonly summary: string;
  /** Shown in order under the title; what the Passage does not have is left out. */
  readonly details: readonly {
    readonly label: string;
    readonly value: string;
  }[];
}

/** One Passage in full. */
export interface Passage extends PassageSummary {
  /** The whole passage, as Soren sends it. */
  readonly text: string;
  /** Where it sits, as text. */
  readonly source: string;
}

/** The body of a 200 from `POST /v0/search`. */
export interface SearchPage {
  readonly passages: readonly PassageSummary[];
  readonly total: number;
  /** The cursor of the next page, or `null` on the last. */
  readonly next: string | null;
  /** By Collection ID, then by choice Filter key. */
  readonly options: Readonly<
    Record<string, Readonly<Record<string, readonly FacetOption[]>>>
  >;
}
