import {
  type Collection,
  type CollectionSearch,
  type FilterValue,
  fitting,
  type SearchStart,
} from "@nanite/use-cases";
import type {
  FeatureCallDetail,
  FeatureCallGroup,
  FeatureCallSummary,
} from "@nanite/features";

/** What a range reads, as on a Filter's chip: "300–400", "from 300", "to 400", or "380". */
function rangeText(from: number | null, to: number | null): string {
  if (from !== null && to !== null) {
    return from === to ? `${from}` : `${from}–${to}`;
  }
  return from === null ? `to ${to ?? ""}` : `from ${from}`;
}

/** One Filter, under its label, with its value as its chip reads it. */
function filterDetail(
  key: string,
  value: FilterValue,
  collection: Collection,
): FeatureCallDetail {
  const definition = collection.filters.find((each) => each.key === key);
  const label = definition?.label ?? key;
  switch (value.kind) {
    case "choice": {
      // A per-search choice has no options to name it, so it shows its value.
      const option =
        definition?.kind === "choice"
          ? definition.options?.find((each) => each.value === value.value)
          : undefined;
      return { label, value: option?.label ?? value.value };
    }
    case "range":
      return { label, value: rangeText(value.from, value.to) };
    case "text":
      return { label, value: `“${value.value}”` };
    default:
      value satisfies never;
      return { label, value: "" };
  }
}

/** One Collection, by its label, with each of its Filters. */
function collectionGroup(
  search: CollectionSearch,
  collection: Collection,
): FeatureCallGroup {
  return {
    heading: collection.label,
    details: Object.entries(search.filters).map(([key, value]) =>
      filterDetail(key, value, collection),
    ),
  };
}

/**
 * What a Launch's card says in the Transcript: `Opened Search`, its query,
 * and each Collection it narrowed the Search to, with its Filters, as the
 * Manifest still lists them. A Launch that named no Collection, or only
 * ones the Manifest no longer lists, searched every Collection, and says so.
 */
export function describeLaunch(
  start: SearchStart,
  collections: readonly Collection[],
): FeatureCallSummary {
  const query = { label: "Query", value: `“${start.query}”` };
  const groups = fitting(start.collections ?? [], collections).flatMap(
    (search) => {
      const collection = collections.find(
        ({ id }) => id === search.collectionId,
      );
      return collection === undefined
        ? []
        : [collectionGroup(search, collection)];
    },
  );
  return {
    title: "Opened Search",
    details:
      groups.length === 0
        ? [query, { label: "In", value: "Every Collection" }]
        : [query],
    groups,
  };
}
