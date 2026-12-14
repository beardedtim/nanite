/**
 * Where a Passage is found: the Collection it belongs to, and its ID there.
 * Both are opaque, URL-safe text, and the ID stays the same across re-indexes
 * while the Passage is unchanged, so a reference can be kept.
 */
export interface PassageRef {
  readonly collectionId: string;
  readonly id: string;
}

/** One fact shown under a Passage's title: `{ label: "By", value: "Augustine" }`. */
export interface PassageDetail {
  readonly label: string;
  readonly value: string;
}

/**
 * One excerpt in a Collection, as a Search lists it: enough to choose it,
 * without its full text.
 */
export interface PassageSummary {
  readonly ref: PassageRef;
  readonly title: string;
  /** One or two sentences on what the Passage says. */
  readonly summary: string;
  /** Shown in order under the title; what a Passage does not have is left out. */
  readonly details: readonly PassageDetail[];
}

/** A Passage in full, as the passage panel shows it. */
export interface Passage extends PassageSummary {
  /** The excerpt itself, as Markdown. */
  readonly text: string;
  /** Where it comes from, as text. */
  readonly source: string;
}

/** One value a choice Filter can take: what the search filters by, and what the User reads. */
export interface FacetOption {
  readonly value: string;
  readonly label: string;
  /** How many Passages matching the Search have it, or `null` when not counted. */
  readonly count: number | null;
  /** The value this one sits under (a tradition's family), or absent. */
  readonly parent?: string;
}

/**
 * A Filter a Collection offers, of a declared kind. `key` names it in a
 * request and in a page's options; `description` is help text.
 */
export type FilterDefinition =
  | {
      readonly kind: "choice";
      readonly key: string;
      readonly label: string;
      readonly description?: string;
      /** Every value, for a choice whose values do not depend on the query; else absent. */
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

/** The kinds of Filter there are. */
export type FilterKind = FilterDefinition["kind"];

/** A body of Passages the User can search, with the Filters it offers. */
export interface Collection {
  /** Opaque to the app. */
  readonly id: string;
  readonly label: string;
  readonly description: string;
  /** In the order the Filters panel shows them; no repeated keys. */
  readonly filters: readonly FilterDefinition[];
}

/**
 * The value a Filter is set to, with its kind. A range has at least one end,
 * and `from` is never above `to`; a text value is trimmed and never blank.
 */
export type FilterValue =
  | { readonly kind: "choice"; readonly value: string }
  | {
      readonly kind: "range";
      readonly from: number | null;
      readonly to: number | null;
    }
  | { readonly kind: "text"; readonly value: string };

/** The Filters set on one Collection, by Filter key; a Filter not set is absent. */
export type CollectionFilters = Readonly<Record<string, FilterValue>>;

/** One Collection a Search covers, and its Filters. */
export interface CollectionSearch {
  readonly collectionId: string;
  readonly filters: CollectionFilters;
}

/**
 * The options of each choice Filter, by Collection ID and then by Filter key,
 * in the order the search gives them. A missing entry means no options.
 */
export type SearchOptions = Readonly<
  Record<string, Readonly<Record<string, readonly FacetOption[]>>>
>;

/** One page of a Search's matches, ranked across its Collections. */
export interface SearchPage {
  readonly passages: readonly PassageSummary[];
  /** How many Passages match the query and Filters, on every page. */
  readonly total: number;
  /** An opaque cursor for the next page, or `null` when there are no more. */
  readonly next: string | null;
  readonly options: SearchOptions;
}

/** Whether two references name the same Passage. */
export function sameRef(a: PassageRef, b: PassageRef): boolean {
  return a.collectionId === b.collectionId && a.id === b.id;
}
