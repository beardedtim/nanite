/**
 * One excerpt of a writing in the corpus, as a Search lists it: enough to
 * choose it, without its full text.
 */
export interface PassageSummary {
  readonly id: string;
  readonly title: string;
  readonly author: string;
  /** The writing the excerpt comes from. */
  readonly work: string;
  readonly era: string;
  readonly sect: string;
  /** One or two sentences on what the Passage says. */
  readonly summary: string;
}

/** A Passage in full, as the passage panel shows it. */
export interface Passage extends PassageSummary {
  /** The excerpt itself, as Markdown. */
  readonly text: string;
  /** The translation it comes from, as text. */
  readonly source: string;
}

/**
 * The Filters on a Search: each limits it to one author, one era or one sect,
 * or is `null` for any.
 */
export interface SearchFilters {
  readonly author: string | null;
  readonly era: string | null;
  readonly sect: string | null;
}

/** No Filter set: a Search over every author, era and sect. */
export const noFilters: SearchFilters = { author: null, era: null, sect: null };

/**
 * The values each Filter can take: those found in the Passages that match the
 * query, with the Filters ignored, in the order the corpus gives them.
 */
export interface SearchFacets {
  readonly authors: readonly string[];
  readonly eras: readonly string[];
  readonly sects: readonly string[];
}

/** One page of a Search's matches. */
export interface SearchPage {
  readonly passages: readonly PassageSummary[];
  /** How many Passages match the query and Filters, on every page. */
  readonly total: number;
  /** An opaque cursor for the next page, or `null` when there are no more. */
  readonly next: string | null;
  readonly facets: SearchFacets;
}
