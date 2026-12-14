import { err, ok, type Result } from "@nanite/lib";
import type {
  CollectionFilters,
  FacetOption,
  FilterValue,
  PassageSummary,
  SearchRequest,
} from "@nanite/use-cases";
import {
  type CorpusPassage,
  type InMemoryCollection,
  type InMemoryFilter,
  passageOf,
} from "./inMemoryCollection";
import { fits, optionsFor, passes } from "./inMemoryFilters";

/** One match: its Collection, the Passage, and how well it matches. */
interface Hit {
  readonly collection: InMemoryCollection;
  readonly passage: CorpusPassage;
  readonly score: number;
  /** Its Collection's place in the request, then its place in the Collection. */
  readonly order: readonly [number, number];
}

/** What a request asks of one Collection, checked against what it declares. */
interface Asked {
  readonly collection: InMemoryCollection;
  readonly filters: readonly (readonly [InMemoryFilter, FilterValue])[];
}

/** A request checked against the Collections, and what it matches. */
interface Answer {
  /** Every match the Filters let through, best first. */
  readonly hits: readonly PassageSummary[];
  readonly options: Record<string, Record<string, FacetOption[]>>;
}

const whitespace = /\s+/u;

/** The trimmed query's words, in lower case. */
function words(query: string): string[] {
  return query.trim().toLowerCase().split(whitespace).filter(Boolean);
}

/** How many times the words appear in the Passage, or 0 when one is missing. */
function scoreOf(passage: CorpusPassage, wanted: readonly string[]): number {
  const haystack = [
    passage.title,
    passage.author,
    passage.work,
    passage.summary,
    passage.text,
  ]
    .join("\n")
    .toLowerCase();
  let score = 0;
  for (const word of wanted) {
    const found = haystack.split(word).length - 1;
    if (found === 0) {
      return 0;
    }
    score += found;
  }
  return score;
}

/** The Collections and Filters `request` names, or why it cannot be searched. */
function check(
  request: SearchRequest,
  collections: readonly InMemoryCollection[],
): Result<Asked[], string> {
  if (request.collections.length === 0) {
    return err("no Collection to search");
  }
  const asked: Asked[] = [];
  for (const { collectionId, filters } of request.collections) {
    const collection = collections.find(({ id }) => id === collectionId);
    if (collection === undefined) {
      return err(`unknown Collection "${collectionId}"`);
    }
    if (asked.some((each) => each.collection === collection)) {
      return err(`Collection "${collectionId}" is listed twice`);
    }
    const checked: [InMemoryFilter, FilterValue][] = [];
    for (const [key, value] of Object.entries(filters)) {
      const filter = collection.filters.find((each) => each.key === key);
      if (filter === undefined) {
        return err(`unknown Filter "${key}" for Collection "${collectionId}"`);
      }
      if (!fits(filter, value)) {
        return err(
          `Filter "${key}" of "${collectionId}" does not take this value`,
        );
      }
      checked.push([filter, value]);
    }
    asked.push({ collection, filters: checked });
  }
  return ok(asked);
}

/**
 * Each choice Filter's options for one Collection: the values of the matches
 * every other Filter lets through, counted.
 */
function collectionOptions(
  asked: Asked,
  matched: readonly CorpusPassage[],
): Record<string, FacetOption[]> {
  const { collection, filters } = asked;
  const options: Record<string, FacetOption[]> = {};
  for (const filter of collection.filters) {
    if (filter.kind === "choice") {
      const through = matched.filter((passage) =>
        filters.every(
          ([other, value]) =>
            other.key === filter.key ||
            passes(collection, passage, other, value),
        ),
      );
      options[filter.key] = optionsFor(collection, filter.key, through);
    }
  }
  return options;
}

function filtersKey(filters: CollectionFilters): [string, FilterValue][] {
  return Object.entries(filters).toSorted(([a], [b]) => a.localeCompare(b));
}

function summaryOf(hit: Hit): PassageSummary {
  const {
    text: _text,
    source: _source,
    ...summary
  } = passageOf(hit.collection.id, hit.passage);
  return summary;
}

function byScore(a: Hit, b: Hit): number {
  return (
    b.score - a.score || a.order[0] - b.order[0] || a.order[1] - b.order[1]
  );
}

/**
 * Every Passage of the requested Collections that matches `request`, merged
 * across them best first, and each Collection's options; or why it cannot be
 * searched.
 */
export function searchCollections(
  request: SearchRequest,
  collections: readonly InMemoryCollection[],
): Result<Answer, string> {
  const checked = check(request, collections);
  if (!checked.ok) {
    return checked;
  }
  const wanted = words(request.query);
  const hits: Hit[] = [];
  const options: Record<string, Record<string, FacetOption[]>> = {};
  checked.value.forEach((asked, place) => {
    const { collection, filters } = asked;
    const scored = collection.passages.map((passage, index) => ({
      collection,
      passage,
      score: wanted.length === 0 ? 0 : scoreOf(passage, wanted),
      order: [place, index] as const,
    }));
    const matched = scored.filter(
      (hit) => wanted.length === 0 || hit.score > 0,
    );
    options[collection.id] = collectionOptions(
      asked,
      matched.map((hit) => hit.passage),
    );
    hits.push(
      ...matched.filter((hit) =>
        filters.every(([filter, value]) =>
          passes(collection, hit.passage, filter, value),
        ),
      ),
    );
  });
  return ok({ hits: hits.toSorted(byScore).map(summaryOf), options });
}

/**
 * What makes two requests the same Search, page apart: their words and their
 * Collections with their Filters, whatever order the Filters' keys came in.
 */
export function searchKey(request: SearchRequest): string {
  return JSON.stringify([
    words(request.query),
    request.collections.map(({ collectionId, filters }) => [
      collectionId,
      filtersKey(filters),
    ]),
  ]);
}
