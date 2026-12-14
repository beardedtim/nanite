import { err, ok, type Result } from "@nanite/lib";
import { type SearchesState, searchesReducer } from "./searchesReducer";
import type { SearchEvent } from "./events";
import type { SearchApi, SearchError, SearchRequest } from "./ports";
import type {
  FacetOption,
  Passage,
  PassageSummary,
  SearchFacets,
  SearchFilters,
  SearchPage,
} from "./search";

/**
 * How the fake answers each call:
 *
 * - `now`: at once, with its page, Passage or `err`.
 * - `never`: never, even when the signal aborts, like a port that ignores it.
 * - `errOnAbort`: once the signal aborts, with an `unavailable` `err`, as the
 *   in-memory adapter does.
 * - `rejectOnAbort`: once the signal aborts, by rejecting with an
 *   `AbortError`, as `fetch` does. A bug for a port, but it must stay quiet.
 */
type Answer = "now" | "never" | "errOnAbort" | "rejectOnAbort";

function answering<Value>(
  answer: Answer,
  now: Result<Value, SearchError>,
  signal: AbortSignal,
): Promise<Result<Value, SearchError>> {
  switch (answer) {
    case "now":
      return Promise.resolve(now);
    case "never":
      return new Promise(() => undefined);
    case "errOnAbort":
      return new Promise((resolve) => {
        signal.addEventListener("abort", () =>
          resolve(err({ kind: "unavailable", detail: "aborted" })),
        );
      });
    case "rejectOnAbort":
      return new Promise((_, reject) => {
        signal.addEventListener("abort", () =>
          reject(new DOMException("The operation was aborted.", "AbortError")),
        );
      });
    default:
      answer satisfies never;
      return Promise.resolve(now);
  }
}

/**
 * Fixtures and an inline fake `SearchApi` for the Search use-case tests. Not
 * exported from the package: adapters ship their own fake.
 */

/** A Facet option whose value is its label, uncounted unless `count` is given. */
function option(value: string, count: number | null = null): FacetOption {
  return { value, label: value, count };
}

export const searchId = "page";

export function aPassage(overrides: Partial<Passage> = {}): Passage {
  return {
    id: "antony-44",
    title: "The cells in the mountains",
    author: "Athanasius",
    work: "Life of Antony",
    era: "Nicene and Post-Nicene (325–451)",
    traditions: ["Desert monastic"],
    summary: "The monks' cells were like tabernacles filled with singing.",
    text: "Their cells were in the mountains, like tabernacles.",
    source: "NPNF2 vol. 4, Athanasius, Life of Antony, ch. 44",
    ...overrides,
  };
}

/** A Passage as a Search lists it, without its text or source. */
export function aSummary(overrides: Partial<PassageSummary> = {}) {
  const { text: _text, source: _source, ...summary } = aPassage(overrides);
  return summary;
}

export const facets: SearchFacets = {
  types: [],
  authors: [option("Athanasius", 1), option("Cassian", 1)],
  eras: [option("Nicene and Post-Nicene (325–451)")],
  traditions: [option("Desert monastic")],
};

export function aPage(overrides: Partial<SearchPage> = {}): SearchPage {
  return {
    passages: [aSummary()],
    total: 2,
    next: "cursor-1",
    facets,
    ...overrides,
  };
}

export const desertFilters: SearchFilters = {
  type: null,
  author: null,
  era: null,
  tradition: "Desert monastic",
};

/** An `err` of each kind the port declares. */
export const errors: readonly (readonly [SearchError["kind"], SearchError])[] =
  [
    ["unavailable", { kind: "unavailable", detail: "ECONNRESET in test" }],
    ["rejected", { kind: "rejected", reason: "a foreign cursor in test" }],
  ];

/**
 * An inline fake `SearchApi`. `search` answers with `page`, and `passage`
 * with `passage` (`undefined` for a missing one), or each with an `err` when
 * `failing` is given. Records every request and the signal it came with.
 */
export function fakeSearchApi(
  options: {
    readonly page?: SearchPage;
    readonly passage?: Passage | undefined;
    readonly failing?: SearchError;
    readonly answer?: Answer;
  } = {},
) {
  const searched: { request: SearchRequest; signal: AbortSignal }[] = [];
  const opened: { id: string; signal: AbortSignal }[] = [];
  const answer = options.answer ?? "now";
  const failure =
    options.failing === undefined ? undefined : err(options.failing);
  const passage = "passage" in options ? options.passage : aPassage();
  const api: SearchApi = {
    search: (request, signal) => {
      searched.push({ request, signal });
      return answering(answer, failure ?? ok(options.page ?? aPage()), signal);
    },
    passage: (id, signal) => {
      opened.push({ id, signal });
      return answering(answer, failure ?? ok(passage), signal);
    },
  };
  return { api, searched, opened };
}

/** A `SearchApi` whose methods throw before they return a promise: a bug. */
export const throwingSearchApi: SearchApi = {
  search: () => {
    throw new Error("a bug in the Search API");
  },
  passage: () => {
    throw new Error("a bug in the Search API");
  },
};

/** A `SearchApi` whose methods return a promise that rejects: a bug. */
export const rejectingSearchApi: SearchApi = {
  search: () => Promise.reject(new Error("a bug in the Search API")),
  passage: () => Promise.reject(new Error("a bug in the Search API")),
};

/** Ports with a signal that is never aborted. */
export function portsFor(search: SearchApi) {
  return { search, signal: new AbortController().signal };
}

/** Folds the events through the reducer, starting from `state`. */
export function fold(
  state: SearchesState,
  events: readonly SearchEvent[],
): SearchesState {
  return events.reduce(searchesReducer, state);
}
