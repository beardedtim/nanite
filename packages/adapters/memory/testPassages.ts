import type {
  CollectionFilters,
  FacetOption,
  SearchPage,
  SearchRequest,
} from "@nanite/use-cases";
import { assert } from "vitest";
import type {
  CorpusPassage,
  InMemoryCollection,
  InMemoryFilter,
} from "./inMemoryCollection";
import type { InMemorySearch } from "./inMemorySearch";

/** Test support for the in-memory search: small Collections and helpers. */

/** A corpus Passage whose every field names `id`, apart from those given. */
export function passage(
  id: string,
  fields: Partial<CorpusPassage> = {},
): CorpusPassage {
  return {
    id,
    title: `Title ${id}`,
    author: "Author A",
    work: `Work ${id}`,
    era: "Era 1",
    traditions: ["Tradition 1"],
    year: 100,
    summary: `Summary ${id}`,
    text: `Text ${id}`,
    source: `Source ${id}`,
    ...fields,
  };
}

/** One Filter of each key the in-memory search knows. */
export const everyFilter: readonly InMemoryFilter[] = [
  { kind: "choice", key: "author", label: "Author" },
  { kind: "choice", key: "era", label: "Era" },
  { kind: "choice", key: "tradition", label: "Tradition" },
  { kind: "range", key: "year", label: "Year" },
  { kind: "text", key: "work", label: "Work" },
];

/** A Collection `id` of `passages` offering `everyFilter`, apart from the fields given. */
export function collection(
  id: string,
  passages: readonly CorpusPassage[],
  fields: Partial<InMemoryCollection> = {},
): InMemoryCollection {
  return {
    id,
    label: `Label ${id}`,
    description: `Description ${id}`,
    filters: everyFilter,
    passages,
    ...fields,
  };
}

export const bread = passage("bread", {
  title: "Daily Bread",
  text: "Give us this day our daily bread.",
});

export const wine = passage("wine", {
  author: "Author B",
  traditions: ["Tradition 2"],
  year: 200,
  text: "The bread and the WINE of the feast.",
});

/** Three Passages that all match `bread`, best first, in this order. */
export const breadCorpus: readonly CorpusPassage[] = [
  bread,
  wine,
  passage("desert", {
    author: "Author C",
    era: "Era 2",
    traditions: ["Tradition 2", "Tradition 3"],
    year: 300,
    work: "Life in the desert",
    summary: "He fled to the desert and ate bread.",
  }),
];

/** The one Collection most tests search: `breadCorpus`. */
export const breadCollection = collection("one", breadCorpus);

/** A request for `query` in the Collection `one`, with `filters`. */
export function inOne(
  query: string,
  filters: CollectionFilters = {},
): SearchRequest {
  return { query, collections: [{ collectionId: "one", filters }] };
}

/** A signal no one aborts. */
export function signal(): AbortSignal {
  return new AbortController().signal;
}

/** Whether `promise` has settled after `afterMs` and pending callbacks. */
export async function settled(
  promise: Promise<unknown>,
  afterMs = 0,
): Promise<boolean> {
  let done = false;
  void promise.then(() => {
    done = true;
  });
  await new Promise((resolve) => setTimeout(resolve, afterMs));
  return done;
}

/** The IDs of a page's Passages, in order. */
export const ids = (found: SearchPage) =>
  found.passages.map((each) => each.ref.id);

/** A page's Passages as `collection/id`, in order. */
export const refs = (found: SearchPage) =>
  found.passages.map(({ ref }) => `${ref.collectionId}/${ref.id}`);

/** An option as the in-memory search makes it: labelled with its value. */
export function option(
  value: string,
  count: number,
  parent?: string,
): FacetOption {
  return parent === undefined
    ? { value, label: value, count }
    : { value, label: value, count, parent };
}

/** The page `search` answers for `request`; throws when it fails. */
export async function page(
  search: InMemorySearch,
  request: SearchRequest,
): Promise<SearchPage> {
  const answer = await search.search(request, signal());
  assert(answer.ok, "the search failed");
  return answer.value;
}

/** Every page of `request`, following `next` until it is `null`. */
export async function pages(
  search: InMemorySearch,
  request: SearchRequest,
): Promise<SearchPage[]> {
  const found = await page(search, request);
  return found.next === null
    ? [found]
    : [found, ...(await pages(search, { ...request, cursor: found.next }))];
}

/** Two Collections whose Passages all say manna, a different number of times. */
export const twoCollections = [
  collection("one", [
    passage("once", { text: "manna" }),
    passage("thrice", { text: "manna manna manna" }),
  ]),
  collection("two", [
    passage("twice", { text: "manna manna" }),
    passage("also-once", { text: "manna" }),
  ]),
];

export const bothCollections: SearchRequest = {
  query: "manna",
  collections: [
    { collectionId: "one", filters: {} },
    { collectionId: "two", filters: {} },
  ],
};
