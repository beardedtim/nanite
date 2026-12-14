import type { SearchEvent } from "./events";
import type { SearchPorts } from "./ports";
import {
  aborted,
  reportingSearchFailures,
  whileActive,
} from "./reportingSearchFailures";
import type { CollectionSearch, SearchPage } from "./search";

async function* loadingMore(
  input: LoadMorePassagesInput,
  ports: SearchPorts,
): AsyncGenerator<SearchEvent, SearchPage | undefined> {
  const { searchId, requestId, query, collections, cursor } = input;
  yield { type: "moreStarted", searchId, requestId };
  // Aborted while the caller held the first event: no port call is made.
  if (ports.signal.aborted) {
    return undefined;
  }
  const page = await whileActive(
    ports.search.search({ query, collections, cursor }, ports.signal),
    ports.signal,
  );
  if (page === aborted || ports.signal.aborted) {
    return undefined;
  }
  if (!page.ok) {
    yield {
      type: "moreFailed",
      searchId,
      requestId,
      message: moreFailedMessage,
    };
    return undefined;
  }
  yield { type: "moreLoaded", searchId, requestId, page: page.value };
  return page.value;
}

/** What the User sees when Load more fails. */
export const moreFailedMessage = "Could not load more passages.";

/**
 * The next page of a loaded Search. The app passes the Search's own `query`
 * and `collections` from its state, and `cursor` from its loaded results' `next`.
 */
export interface LoadMorePassagesInput {
  readonly searchId: string;
  /** New for each call; see `SearchEvent`. */
  readonly requestId: string;
  readonly query: string;
  readonly collections: readonly CollectionSearch[];
  readonly cursor: string;
}

/**
 * Loads the page after `cursor` and adds its Passages to the Search's
 * results. Returns the page, or `undefined` when it cannot be loaded. Never
 * throws: an `err` of any kind, or a bug, is reported as `moreFailed`, and
 * the Passages already loaded stay. Once `signal` aborts it ends with no
 * further events.
 */
export async function* loadMorePassages(
  input: LoadMorePassagesInput,
  ports: SearchPorts,
): AsyncGenerator<SearchEvent, SearchPage | undefined> {
  return yield* reportingSearchFailures(
    loadingMore(input, ports),
    {
      type: "moreFailed",
      searchId: input.searchId,
      requestId: input.requestId,
      message: moreFailedMessage,
    },
    ports.signal,
    undefined,
  );
}
