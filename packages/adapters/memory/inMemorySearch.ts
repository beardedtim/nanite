import { err, ok, type Result } from "@nanite/lib";
import type {
  FacetOption,
  Passage,
  PassageSummary,
  SearchApi,
  SearchError,
  SearchFacets,
  SearchFilters,
  SearchPage,
  SearchRequest,
} from "@nanite/use-cases";
import { fathersCorpus } from "./fathersCorpus";

const aborted = { kind: "unavailable", detail: "aborted" } as const;

/** A cursor names where the next page starts, for one query and its Filters. */
interface Cursor {
  readonly key: string;
  readonly offset: number;
}

const whitespace = /\s+/u;

function words(query: string): string[] {
  return query.trim().toLowerCase().split(whitespace).filter(Boolean);
}

function matches(passage: Passage, wanted: readonly string[]): boolean {
  const haystack = [
    passage.title,
    passage.author,
    passage.work,
    passage.summary,
    passage.text,
  ]
    .join("\n")
    .toLowerCase();
  return wanted.every((word) => haystack.includes(word));
}

/** Its Passages carry no Type, so a set `type` Filter lets none through. */
function passes(passage: Passage, filters: SearchFilters): boolean {
  return (
    filters.type === null &&
    (filters.author === null || passage.author === filters.author) &&
    (filters.era === null || passage.era === filters.era) &&
    (filters.tradition === null ||
      passage.traditions.includes(filters.tradition))
  );
}

/** Each distinct value once, in order, as a Facet option labelled with itself and uncounted. */
function facetOptions(values: readonly (string | null)[]): FacetOption[] {
  return [
    ...new Set(values.filter((value): value is string => value !== null)),
  ].map((value) => ({ value, label: value, count: null }));
}

function facetsOf(passages: readonly Passage[]): SearchFacets {
  return {
    types: [],
    authors: facetOptions(passages.map((passage) => passage.author)),
    eras: facetOptions(passages.map((passage) => passage.era)),
    traditions: facetOptions(passages.flatMap((passage) => passage.traditions)),
  };
}

function summaryOf(passage: Passage): PassageSummary {
  return {
    id: passage.id,
    title: passage.title,
    author: passage.author,
    work: passage.work,
    era: passage.era,
    traditions: [...passage.traditions],
    summary: passage.summary,
  };
}

function failure(kind: SearchError["kind"]): SearchError {
  const said = "search failed (in-memory search told to fail)";
  return kind === "unavailable"
    ? { kind, detail: said }
    : { kind, reason: said };
}

export interface InMemorySearchOptions {
  /** The corpus to search, in the order results and facets keep. Default `fathersCorpus`. */
  readonly passages?: readonly Passage[];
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
 * - A Passage matches when every word of the trimmed query appears, in any
 *   case, in its title, author, work, summary or text. Matches keep corpus
 *   order; a blank query matches every Passage.
 * - Filters are exact: the author and era Filters match a Passage's own, the
 *   tradition Filter any one of its traditions. Its Passages carry no Type,
 *   so a set `type` Filter matches none. `total` counts the matches the
 *   Filters let through.
 * - `facets` list the values of every match, with the Filters ignored, in
 *   corpus order, each labelled with itself and uncounted. `types` is always
 *   empty.
 * - `next` is an opaque cursor this instance made for this query and these
 *   Filters. Any other cursor is `rejected`: one it never made, or one it made
 *   for another query or other Filters.
 * - Each call answers after `delayMs`, and after `release()` while held: an
 *   `err` while failing (as things stand when it answers), else its result.
 *   When `signal` aborts, it answers `unavailable` with detail `aborted` at
 *   once, held or not. It never rejects.
 * - Passages are copied in and out, so callers never share one.
 */
export function createInMemorySearch(
  options: InMemorySearchOptions = {},
): InMemorySearch {
  const corpus = structuredClone(options.passages ?? fathersCorpus);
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
    const wanted = words(request.query);
    const { filters } = request;
    const key = JSON.stringify([
      wanted,
      filters.type,
      filters.author,
      filters.era,
      filters.tradition,
    ]);
    let offset = 0;
    if (request.cursor !== undefined) {
      const cursor = cursors.get(request.cursor);
      if (cursor === undefined || cursor.key !== key) {
        return err({
          kind: "rejected",
          reason: "not a cursor this search made for this query and Filters",
        });
      }
      ({ offset } = cursor);
    }
    const matched = corpus.filter((passage) => matches(passage, wanted));
    const filtered = matched.filter((passage) => passes(passage, filters));
    const end = offset + pageSize;
    let next: string | null = null;
    if (end < filtered.length) {
      next = `in-memory-page-${cursors.size + 1}`;
      cursors.set(next, { key, offset: end });
    }
    return ok({
      passages: filtered.slice(offset, end).map(summaryOf),
      total: filtered.length,
      next,
      facets: facetsOf(matched),
    });
  }

  return {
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
    passage: async (id, signal) => {
      if (!(await ready(signal))) {
        return err(aborted);
      }
      if (failing !== undefined) {
        return err(failure(failing));
      }
      const found = corpus.find((passage) => passage.id === id);
      return ok(found === undefined ? undefined : structuredClone(found));
    },
  };
}
