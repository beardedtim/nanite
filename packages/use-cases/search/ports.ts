import type { Result } from "@nanite/lib";
import type {
  CollectionSearch,
  Passage,
  PassageRef,
  SearchPage,
} from "./search";

/**
 * Why a Search or a Passage could not be loaded. Plain data, told apart by
 * `kind`:
 *
 * - `unavailable`: the search service could not be reached or failed.
 * - `rejected`: it refused the request, such as a cursor it did not make.
 *
 * `detail` and `reason` are for logs, never for the User.
 */
export type SearchError =
  | { readonly kind: "unavailable"; readonly detail: string }
  | { readonly kind: "rejected"; readonly reason: string };

export interface SearchRequest {
  readonly query: string;
  /** One or more, each Collection once, each with its own Filters. */
  readonly collections: readonly CollectionSearch[];
  /** From the previous page's `next`; left out for the first page. */
  readonly cursor?: string;
}

/**
 * Where Passages come from. Each method reports an expected failure as an
 * `err`; its promise rejects only for a bug. Each honours `signal`.
 */
export interface SearchApi {
  readonly search: (
    request: SearchRequest,
    signal: AbortSignal,
  ) => Promise<Result<SearchPage, SearchError>>;
  /** `ok(undefined)` when the Collection has no Passage with this ID. */
  readonly passage: (
    ref: PassageRef,
    signal: AbortSignal,
  ) => Promise<Result<Passage | undefined, SearchError>>;
}

/** Chooses the featured passage. A port so tests can fix the choice. */
export interface FeaturedPassages {
  readonly pick: () => Passage;
}

/**
 * The ports every effectful Search use-case takes. Aborting `signal` ends the
 * use-case with no further events: a superseded request is not a failure.
 */
export interface SearchPorts {
  readonly search: SearchApi;
  readonly signal: AbortSignal;
}
