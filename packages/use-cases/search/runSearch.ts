import type { SearchEvent } from "./events";
import type { SearchPorts } from "./ports";
import {
  aborted,
  reportingSearchFailures,
  whileActive,
} from "./reportingSearchFailures";
import type { CollectionSearch, SearchPage } from "./search";

async function* searching(
  input: RunSearchInput,
  ports: SearchPorts,
): AsyncGenerator<SearchEvent, SearchPage | undefined> {
  const { searchId, requestId, query, collections } = input;
  yield { type: "searchStarted", searchId, requestId, query, collections };
  // Aborted while the caller held the first event: no port call is made.
  if (ports.signal.aborted) {
    return undefined;
  }
  const page = await whileActive(
    ports.search.search({ query, collections }, ports.signal),
    ports.signal,
  );
  if (page === aborted || ports.signal.aborted) {
    return undefined;
  }
  if (!page.ok) {
    yield {
      type: "searchFailed",
      searchId,
      requestId,
      message: searchFailedMessage,
    };
    return undefined;
  }
  yield { type: "searchLoaded", searchId, requestId, page: page.value };
  return page.value;
}

/** What the User sees when a search fails. */
export const searchFailedMessage = "Could not search right now.";

export interface RunSearchInput {
  readonly searchId: string;
  /** New for each call; see `SearchEvent`. */
  readonly requestId: string;
  readonly query: string;
  /** One or more, each Collection once. */
  readonly collections: readonly CollectionSearch[];
}

/**
 * Searches `collections` for the first page of Passages matching `query`, each
 * Collection with its own Filters. `searchStarted` records both on the Search, so Load more and Try again can
 * reuse them. Returns the page, or `undefined` when it cannot be loaded.
 * Never throws: an `err` of any kind, or a bug, is reported as `searchFailed`.
 * Once `signal` aborts it ends with no further events.
 */
export async function* runSearch(
  input: RunSearchInput,
  ports: SearchPorts,
): AsyncGenerator<SearchEvent, SearchPage | undefined> {
  return yield* reportingSearchFailures(
    searching(input, ports),
    {
      type: "searchFailed",
      searchId: input.searchId,
      requestId: input.requestId,
      message: searchFailedMessage,
    },
    ports.signal,
    undefined,
  );
}
