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
  /** The era's label, or `null` when the search service does not know it. */
  readonly era: string | null;
  /** The names of the author's traditions (`["Protestant (Anglican)"]`); empty when unknown. */
  readonly traditions: readonly string[];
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
 * The Filters on a Search: each limits it to one type, one author, one era or
 * one tradition, or is `null` for any. Each holds a Facet option's `value`.
 */
export interface SearchFilters {
  readonly type: string | null;
  readonly author: string | null;
  readonly era: string | null;
  readonly tradition: string | null;
}

/** No Filter set: a Search over every type, author, era and tradition. */
export const noFilters: SearchFilters = {
  type: null,
  author: null,
  era: null,
  tradition: null,
};

/** One value a Filter can take: what the search service filters by, and what the User reads. */
export interface FacetOption {
  readonly value: string;
  readonly label: string;
  /** How many Passages matching the query have it, or `null` when not counted. */
  readonly count: number | null;
}

/**
 * The values each Filter can take: those of the Passages that match the
 * query, with the author, era and tradition Filters ignored, in the order the
 * search service gives them. A Filter with no values is not offered.
 */
export interface SearchFacets {
  readonly types: readonly FacetOption[];
  readonly authors: readonly FacetOption[];
  readonly eras: readonly FacetOption[];
  readonly traditions: readonly FacetOption[];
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
