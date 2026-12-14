// The Collections the API offers: one per Soren source, read from Soren's
// `GET /api/sources` and kept in memory.
import type { Log } from "../log";
import { askSoren, type Soren } from "./soren";
import {
  type SorenFilter,
  type SorenSource,
  sorenSourcesSchema,
} from "./sorenWire";
import type { Collection, FacetOption, FilterDefinition } from "./wire";

const ok = 200;

/** How long a list read from Soren is served before it is read again: 5 minutes. */
const freshMs = 300_000;

/** How long after a failed read Soren is asked again: 30 seconds. */
const retryMs = 30_000;

/** A Filter Soren declares, in nanite's words; Soren's names and descriptions as they are. */
function filterDefinition(filter: SorenFilter): FilterDefinition {
  const common = {
    key: filter.key,
    label: filter.name,
    ...(filter.description === undefined
      ? {}
      : { description: filter.description }),
  };
  switch (filter.kind) {
    case "choice": {
      if (filter.options !== "fixed" || filter.values === undefined) {
        return { kind: "choice", ...common };
      }
      const options = filter.values.map((value): FacetOption => ({
        value: value.key,
        label: value.name,
        count: null,
        ...(value.parent === undefined ? {} : { parent: value.parent }),
      }));
      return { kind: "choice", ...common, options };
    }
    case "range": {
      const { min, max, step } = filter;
      return {
        kind: "range",
        ...common,
        ...(min === undefined ? {} : { min }),
        ...(max === undefined ? {} : { max }),
        ...(step === undefined ? {} : { step }),
      };
    }
    case "text":
      return {
        kind: "text",
        ...common,
        ...(filter.placeholder === undefined
          ? {}
          : { placeholder: filter.placeholder }),
      };
    default:
      return filter satisfies never;
  }
}

/** Each item once, the first of those with the same key. */
function firstOfEach<T>(items: readonly T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const itemKey = key(item);
    if (seen.has(itemKey)) {
      return false;
    }
    seen.add(itemKey);
    return true;
  });
}

/** Soren's sources as Collections, in Soren's order; a repeated key keeps its first. */
function collectionsOf(
  sources: readonly (SorenSource | undefined)[],
): Collection[] {
  const readable = sources.filter((source) => source !== undefined);
  return firstOfEach(readable, (source) => source.key).map((source) => ({
    id: source.key,
    label: source.name,
    description: source.description,
    filters: firstOfEach(
      source.filters.filter((filter) => filter !== undefined),
      (filter) => filter.key,
    ).map(filterDefinition),
  }));
}

/** What the cache needs. */
export interface CollectionsDependencies {
  readonly soren: Soren;
  readonly log: Log;
  /** How long Soren has to answer. */
  readonly sorenTimeLimitMs: number;
  /** The time now, in milliseconds; `Date.now` unless a test sets the clock. */
  readonly now: () => number;
}

/** The Collections, read from Soren at most every 5 minutes. */
export interface CollectionsCache {
  /**
   * The Collections, read from Soren first when the list is older than 5
   * minutes (or there is none). A failed read keeps the last good list, and
   * Soren is asked again 30 seconds later at the soonest. `undefined` until
   * Soren has been read once.
   */
  readonly current: () => Promise<readonly Collection[] | undefined>;
  /** The list as it is now, without asking Soren. */
  readonly last: () => readonly Collection[] | undefined;
}

/**
 * The cache of Soren's sources as Collections. Requests at once share one
 * read, which runs to its end (or Soren's time limit) whoever waits for it.
 */
export function collectionsCache(
  dependencies: CollectionsDependencies,
): CollectionsCache {
  let list: readonly Collection[] | undefined;
  let readAt = Number.NEGATIVE_INFINITY;
  let triedAt = Number.NEGATIVE_INFINITY;
  let reading: Promise<void> | undefined;

  async function read(): Promise<void> {
    const signal = AbortSignal.timeout(dependencies.sorenTimeLimitMs);
    const answer = await askSoren(
      dependencies.soren,
      { path: "/api/sources" },
      signal,
    );
    if (answer.status !== ok) {
      throw new Error(`Soren answered ${answer.status}`);
    }
    const parsed = sorenSourcesSchema.safeParse(answer.body);
    if (!parsed.success) {
      throw new Error("Soren's sources are not in the shape nanite reads", {
        cause: parsed.error,
      });
    }
    list = collectionsOf(parsed.data.sources);
    readAt = dependencies.now();
  }

  function due(): boolean {
    const now = dependencies.now();
    return now - readAt >= freshMs && now - triedAt >= retryMs;
  }

  return {
    current: async () => {
      if (reading === undefined && due()) {
        triedAt = dependencies.now();
        reading = read()
          .catch((cause: unknown) => {
            dependencies.log("Search Collections are unavailable", cause);
          })
          .finally(() => {
            reading = undefined;
          });
      }
      await reading;
      return list;
    },
    last: () => list,
  };
}
