import { err, ok, type Result } from "@nanite/lib";
import type {
  Collection,
  SearchApi,
  SearchError,
  SearchPage,
  SearchRequest,
} from "@nanite/use-cases";
import { inMemoryCollections } from "./fathersCorpus";
import {
  declared,
  type InMemoryCollection,
  passageOf,
} from "./inMemoryCollection";
import { searchCollections, searchKey } from "./inMemoryQuery";

const aborted = { kind: "unavailable", detail: "aborted" } as const;

/** A cursor names where the next page starts, for one query and its Filters. */
interface Cursor {
  readonly key: string;
  readonly offset: number;
}

function failure(kind: SearchError["kind"]): SearchError {
  const said = "search failed (in-memory search told to fail)";
  return kind === "unavailable"
    ? { kind, detail: said }
    : { kind, reason: said };
}

export interface InMemorySearchOptions {
  /** The Collections it serves, with their Passages. Default `inMemoryCollections`. */
  readonly collections?: readonly InMemoryCollection[];
  /** How many Passages a page holds. Default 10. */
  readonly pageSize?: number;
  /** How long each call waits before answering, in milliseconds. Default 0. */
  readonly delayMs?: number;
  /** Every call answers an `err` of this kind, until `succeed()`. */
  readonly failing?: SearchError["kind"];
  /** Starts held, as if `hold()` were called first. */
  readonly holding?: boolean;
}

export interface InMemorySearch extends SearchApi {
  /** The Collections it serves, as a Manifest declares them, in order. */
  readonly collections: readonly Collection[];
  /** Every request `search` has received, in order, held and failed ones included. */
  readonly requests: readonly SearchRequest[];
  /** Makes every call answer an `err` of `kind`, until `succeed()`. */
  readonly fail: (kind: SearchError["kind"]) => void;
  /** Stops failing: later answers are results again. */
  readonly succeed: () => void;
  /** Makes every call from now on wait, before answering, until `release()`. */
  readonly hold: () => void;
  /**
   * Lets every held call answer, and stops holding: later calls answer at
   * once, until the next `hold()`.
   */
  readonly release: () => void;
}

/**
 * A `SearchApi` kept in memory, for tests, `renderApp` and the app until a
 * real search service exists.
 *
 * - A request names one or more of its Collections, each once, with Filters
 *   each Collection declares, of their kind. Any other request is
 *   `rejected`.
 * - A Passage matches when every word of the trimmed query appears, in any
 *   case, in its title, author, work, summary or text; a blank query matches
 *   every Passage. Its score is how many times the words appear. Matches
 *   from every Collection are merged into one list, best score first, ties
 *   in the request's Collection order and then corpus order.
 * - Filters are as `InMemoryFilter` describes. `total` counts the matches
 *   the Filters let through.
 * - `options` has, for each Collection searched, each choice Filter's values
 *   among the matches that every other Filter of that Collection lets
 *   through, each labelled with itself and counted, in corpus order. A
 *   tradition Filter lists each family before the traditions under it.
 * - `next` is an opaque cursor this instance made for this query, these
 *   Collections and these Filters. Any other cursor is `rejected`: one it
 *   never made, or one it made for another Search.
 * - Each call answers after `delayMs`, and after `release()` while held: an
 *   `err` while failing (as things stand when it answers), else its result.
 *   When `signal` aborts, it answers `unavailable` with detail `aborted` at
 *   once, held or not. It never rejects.
 * - `passage` answers `undefined` for a Collection it does not serve, or an
 *   ID that Collection does not hold.
 * - Passages are copied in and out, so callers never share one.
 */
export function createInMemorySearch(
  options: InMemorySearchOptions = {},
): InMemorySearch {
  const collections = structuredClone(
    options.collections ?? inMemoryCollections,
  );
  const pageSize = options.pageSize ?? 10;
  const delayMs = options.delayMs ?? 0;
  let { failing } = options;
  let holding = options.holding === true;
  let waiting: (() => void)[] = [];
  const requests: SearchRequest[] = [];
  const cursors = new Map<string, Cursor>();

  /** Waits out the delay and any hold; `false` when `signal` aborts first. */
  async function ready(signal: AbortSignal): Promise<boolean> {
    if (signal.aborted) {
      return false;
    }
    if (delayMs > 0 && !(await pause(signal))) {
      return false;
    }
    if (holding && !(await held(signal))) {
      return false;
    }
    return !signal.aborted;
  }

  function pause(signal: AbortSignal): Promise<boolean> {
    return new Promise((resolve) => {
      const done = (finished: boolean) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", onAbort);
        resolve(finished);
      };
      const onAbort = () => done(false);
      const timer = setTimeout(() => done(true), delayMs);
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }

  function held(signal: AbortSignal): Promise<boolean> {
    return new Promise((resolve) => {
      const onRelease = () => {
        signal.removeEventListener("abort", onAbort);
        resolve(true);
      };
      const onAbort = () => {
        waiting = waiting.filter((waiter) => waiter !== onRelease);
        resolve(false);
      };
      waiting.push(onRelease);
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }

  function answer(request: SearchRequest): Result<SearchPage, SearchError> {
    const found = searchCollections(request, collections);
    if (!found.ok) {
      return err({ kind: "rejected", reason: found.error });
    }
    const key = searchKey(request);
    let offset = 0;
    if (request.cursor !== undefined) {
      const cursor = cursors.get(request.cursor);
      if (cursor === undefined || cursor.key !== key) {
        return err({
          kind: "rejected",
          reason: "not a cursor this search made for this Search",
        });
      }
      ({ offset } = cursor);
    }
    const { hits, options: choices } = found.value;
    const end = offset + pageSize;
    let next: string | null = null;
    if (end < hits.length) {
      next = `in-memory-page-${cursors.size + 1}`;
      cursors.set(next, { key, offset: end });
    }
    return ok({
      passages: hits.slice(offset, end),
      total: hits.length,
      next,
      options: choices,
    });
  }

  return {
    get collections() {
      return collections.map(declared);
    },
    get requests() {
      return structuredClone(requests);
    },
    fail: (kind) => {
      failing = kind;
    },
    succeed: () => {
      failing = undefined;
    },
    hold: () => {
      holding = true;
    },
    release: () => {
      holding = false;
      const released = waiting;
      waiting = [];
      for (const resolve of released) {
        resolve();
      }
    },
    search: async (request, signal) => {
      const received = structuredClone(request);
      requests.push(received);
      if (!(await ready(signal))) {
        return err(aborted);
      }
      if (failing !== undefined) {
        return err(failure(failing));
      }
      return answer(received);
    },
    passage: async (ref, signal) => {
      if (!(await ready(signal))) {
        return err(aborted);
      }
      if (failing !== undefined) {
        return err(failure(failing));
      }
      const collection = collections.find(({ id }) => id === ref.collectionId);
      const found = collection?.passages.find(({ id }) => id === ref.id);
      return ok(
        collection === undefined || found === undefined
          ? undefined
          : passageOf(collection.id, found),
      );
    },
  };
}
