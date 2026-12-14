import {
  type Collection,
  type CollectionSearch,
  type FilterValue,
  fitting,
  type SearchStart,
} from "@nanite/use-cases";

/** What a range reads, as on a Filter's chip: "300–400", "from 300", "to 400", or "380". */
function rangeText(from: number | null, to: number | null): string {
  if (from !== null && to !== null) {
    return from === to ? `${from}` : `${from}–${to}`;
  }
  return from === null ? `to ${to ?? ""}` : `from ${from}`;
}

/** One Filter as "Label: value", read as its chip reads it. */
function filterText(
  key: string,
  value: FilterValue,
  collection: Collection,
): string {
  const definition = collection.filters.find((each) => each.key === key);
  const label = definition?.label ?? key;
  switch (value.kind) {
    case "choice": {
      // A per-search choice has no options to name it, so it shows its value.
      const option =
        definition?.kind === "choice"
          ? definition.options?.find((each) => each.value === value.value)
          : undefined;
      return `${label}: ${option?.label ?? value.value}`;
    }
    case "range":
      return `${label}: ${rangeText(value.from, value.to)}`;
    case "text":
      return `${label}: “${value.value}”`;
    default:
      value satisfies never;
      return label;
  }
}

/** One Collection by its label, then each of its Filters: "Writings · Author: augustine". */
function collectionText(
  search: CollectionSearch,
  collections: readonly Collection[],
): string {
  const collection = collections.find(({ id }) => id === search.collectionId);
  if (collection === undefined) {
    return search.collectionId;
  }
  return [
    collection.label,
    ...Object.entries(search.filters).map(([key, value]) =>
      filterText(key, value, collection),
    ),
  ].join(" · ");
}

/**
 * What a Launch says in the Transcript: `Opened Search for “grace”`, and,
 * when it narrowed the Search, ` in ` its Collections and Filters
 * (`in Writings · Author: augustine`), as the Manifest still lists them. A
 * Launch whose Collections the Manifest no longer lists searched every
 * Collection, so it names none.
 */
export function describeLaunch(
  start: SearchStart,
  collections: readonly Collection[],
): string {
  const opened = `Opened Search for “${start.query}”`;
  const narrowed = fitting(start.collections ?? [], collections);
  return narrowed.length === 0
    ? opened
    : `${opened} in ${narrowed.map((each) => collectionText(each, collections)).join("; ")}`;
}
