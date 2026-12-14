import type { SearchEvent } from "./events";
import { loadMorePassages, moreFailedMessage } from "./loadMorePassages";
import { openPassage, passageFailedMessage } from "./openPassage";
import type { SearchPorts } from "./ports";
import { runSearch, searchFailedMessage } from "./runSearch";
import { antony, desertSearch, searchId } from "./testSearch";

interface UseCase {
  readonly name: string;
  readonly start: (ports: SearchPorts) => AsyncGenerator<SearchEvent, unknown>;
  /** The event it starts with. */
  readonly started: SearchEvent;
  /** The failure event it ends with. */
  readonly failed: SearchEvent;
}

/**
 * Each effectful Search use-case, started with fixed input, with the event it
 * starts with and the failure it ends with. For the tests every use-case must
 * pass alike: the safety net and aborting.
 */
export const everyUseCase: readonly UseCase[] = [
  {
    name: "runSearch",
    start: (ports: SearchPorts) =>
      runSearch(
        {
          searchId,
          requestId: "r-1",
          query: "prayer",
          collections: desertSearch,
        },
        ports,
      ),
    started: {
      type: "searchStarted",
      searchId,
      requestId: "r-1",
      query: "prayer",
      collections: desertSearch,
    },
    failed: {
      type: "searchFailed",
      searchId,
      requestId: "r-1",
      message: searchFailedMessage,
    },
  },
  {
    name: "loadMorePassages",
    start: (ports: SearchPorts) =>
      loadMorePassages(
        {
          searchId,
          requestId: "r-2",
          query: "prayer",
          collections: desertSearch,
          cursor: "cursor-1",
        },
        ports,
      ),
    started: { type: "moreStarted", searchId, requestId: "r-2" },
    failed: {
      type: "moreFailed",
      searchId,
      requestId: "r-2",
      message: moreFailedMessage,
    },
  },
  {
    name: "openPassage",
    start: (ports: SearchPorts) =>
      openPassage({ searchId, requestId: "r-3", ref: antony }, ports),
    started: {
      type: "passageOpening",
      searchId,
      requestId: "r-3",
      ref: antony,
    },
    failed: {
      type: "passageFailed",
      searchId,
      requestId: "r-3",
      ref: antony,
      message: passageFailedMessage,
    },
  },
];
