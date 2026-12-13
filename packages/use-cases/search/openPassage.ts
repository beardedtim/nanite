import type { SearchEvent } from "./events";
import type { SearchPorts } from "./ports";
import {
  aborted,
  reportingSearchFailures,
  whileActive,
} from "./reportingSearchFailures";
import type { Passage } from "./search";

async function* opening(
  input: OpenPassageInput,
  ports: SearchPorts,
): AsyncGenerator<SearchEvent, Passage | undefined> {
  const { searchId, requestId, passageId } = input;
  yield { type: "passageOpening", searchId, requestId, passageId };
  // Aborted while the caller held the first event: no port call is made.
  if (ports.signal.aborted) {
    return undefined;
  }
  const found = await whileActive(
    ports.search.passage(passageId, ports.signal),
    ports.signal,
  );
  if (found === aborted || ports.signal.aborted) {
    return undefined;
  }
  if (!found.ok) {
    yield {
      type: "passageFailed",
      searchId,
      requestId,
      passageId,
      message: passageFailedMessage,
    };
    return undefined;
  }
  if (found.value === undefined) {
    yield { type: "passageMissing", searchId, requestId, passageId };
    return undefined;
  }
  yield { type: "passageOpened", searchId, requestId, passage: found.value };
  return found.value;
}

/** What the User sees when a Passage cannot be opened. */
export const passageFailedMessage = "Could not open this passage.";

export interface OpenPassageInput {
  readonly searchId: string;
  /** New for each call; see `SearchEvent`. */
  readonly requestId: string;
  readonly passageId: string;
}

/**
 * Opens one Passage in full in the Search. Returns it, or `undefined` when no
 * Passage has this ID (`passageMissing`) or it cannot be loaded. Never throws:
 * an `err` of any kind, or a bug, is reported as `passageFailed`, which names
 * the Passage so it can be tried again. Once `signal` aborts it ends with no
 * further events.
 */
export async function* openPassage(
  input: OpenPassageInput,
  ports: SearchPorts,
): AsyncGenerator<SearchEvent, Passage | undefined> {
  return yield* reportingSearchFailures(
    opening(input, ports),
    {
      type: "passageFailed",
      searchId: input.searchId,
      requestId: input.requestId,
      passageId: input.passageId,
      message: passageFailedMessage,
    },
    ports.signal,
    undefined,
  );
}
