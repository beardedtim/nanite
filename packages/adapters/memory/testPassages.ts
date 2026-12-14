import type { Passage, SearchFilters, SearchPage } from "@nanite/use-cases";

/** Test support for the in-memory search: a small corpus and helpers. */

export const anyFilters: SearchFilters = {
  type: null,
  author: null,
  era: null,
  tradition: null,
};

/** A Passage whose every field names `id`, apart from those given. */
export function passage(id: string, fields: Partial<Passage> = {}): Passage {
  return {
    id,
    title: `Title ${id}`,
    author: "Author A",
    work: `Work ${id}`,
    era: "Era 1",
    traditions: ["Tradition 1"],
    summary: `Summary ${id}`,
    text: `Text ${id}`,
    source: `Source ${id}`,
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
  text: "The bread and the WINE of the feast.",
});

/** Three Passages that all match `bread`, in this order. */
export const breadCorpus: readonly Passage[] = [
  bread,
  wine,
  passage("desert", {
    author: "Author C",
    era: "Era 2",
    traditions: ["Tradition 2", "Tradition 3"],
    work: "Life in the desert",
    summary: "He fled to the desert and ate bread.",
  }),
];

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
export const ids = (found: SearchPage) => found.passages.map((each) => each.id);

/** Facet options as the in-memory search makes them: labelled with their value, uncounted. */
export const options = (...values: string[]) =>
  values.map((value) => ({ value, label: value, count: null }));
