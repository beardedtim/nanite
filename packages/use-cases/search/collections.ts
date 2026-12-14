import type {
  Collection,
  CollectionFilters,
  CollectionSearch,
  FilterDefinition,
  FilterValue,
} from "./search";

function fittingFilters(
  filters: CollectionFilters,
  definitions: readonly FilterDefinition[],
): CollectionFilters {
  const kept: Record<string, FilterValue> = {};
  for (const [key, value] of Object.entries(filters)) {
    const definition = definitions.find((each) => each.key === key);
    if (definition !== undefined && fits(definition, value)) {
      kept[key] = value;
    }
  }
  return kept;
}

/** Every Collection, unfiltered, in the Manifest's order: where a new Search starts. */
export function everyCollection(
  collections: readonly Collection[],
): readonly CollectionSearch[] {
  return collections.map(({ id }) => ({ collectionId: id, filters: {} }));
}

/**
 * Whether `value` is one `definition` takes: the same kind, a range with at
 * least one end and `from` not above `to`, a text that is not blank.
 */
export function fits(
  definition: FilterDefinition,
  value: FilterValue,
): boolean {
  if (definition.kind !== value.kind) {
    return false;
  }
  switch (value.kind) {
    case "choice":
      return value.value !== "";
    case "range":
      return (
        (value.from !== null || value.to !== null) &&
        (value.from === null || Number.isFinite(value.from)) &&
        (value.to === null || Number.isFinite(value.to)) &&
        (value.from === null || value.to === null || value.from <= value.to)
      );
    case "text":
      return value.value.trim() !== "";
    default:
      value satisfies never;
      return false;
  }
}

/**
 * The chosen Collections that `collections` still lists, each with only the
 * Filters it still declares, of the same kind. Keeps the chosen order and
 * the first of any repeated Collection. Pure.
 */
export function fitting(
  chosen: readonly CollectionSearch[],
  collections: readonly Collection[],
): readonly CollectionSearch[] {
  const seen = new Set<string>();
  const kept: CollectionSearch[] = [];
  for (const search of chosen) {
    const collection = collections.find(({ id }) => id === search.collectionId);
    if (collection !== undefined && !seen.has(collection.id)) {
      seen.add(collection.id);
      kept.push({
        collectionId: collection.id,
        filters: fittingFilters(search.filters, collection.filters),
      });
    }
  }
  return kept;
}

/**
 * The chosen Collections as `fitting` keeps them, or every Collection, unfiltered,
 * when none were chosen or none fit: where an Assistant's Launch starts. Pure.
 */
export function fittingOrEvery(
  chosen: readonly CollectionSearch[] | undefined,
  collections: readonly Collection[],
): readonly CollectionSearch[] {
  const kept = fitting(chosen ?? [], collections);
  return kept.length === 0 ? everyCollection(collections) : kept;
}

/** The same Collections with no Filters: what a new query searches. */
export function unfiltered(
  chosen: readonly CollectionSearch[],
): readonly CollectionSearch[] {
  return chosen.map(({ collectionId }) => ({ collectionId, filters: {} }));
}

/**
 * The chosen Collections with `collectionId` added, unfiltered, in the order
 * `collections` lists them. Unchanged when it is already chosen.
 */
export function withCollection(
  chosen: readonly CollectionSearch[],
  collectionId: string,
  collections: readonly Collection[],
): readonly CollectionSearch[] {
  if (chosen.some((each) => each.collectionId === collectionId)) {
    return chosen;
  }
  const added = [...chosen, { collectionId, filters: {} }];
  const order = (search: CollectionSearch) =>
    collections.findIndex(({ id }) => id === search.collectionId);
  return added.toSorted((a, b) => order(a) - order(b));
}

/**
 * The chosen Collections without `collectionId`, and its Filters. Unchanged
 * when it is the last one chosen: a Search always covers one at least.
 */
export function withoutCollection(
  chosen: readonly CollectionSearch[],
  collectionId: string,
): readonly CollectionSearch[] {
  const left = chosen.filter((each) => each.collectionId !== collectionId);
  return left.length === 0 ? chosen : left;
}

/**
 * The chosen Collections with one Filter set to `value`, or cleared when
 * `value` is `null`. A Collection not chosen is left alone.
 */
export function withFilter(
  chosen: readonly CollectionSearch[],
  collectionId: string,
  key: string,
  value: FilterValue | null,
): readonly CollectionSearch[] {
  return chosen.map((search) => {
    if (search.collectionId !== collectionId) {
      return search;
    }
    const { [key]: _cleared, ...rest } = search.filters;
    return {
      collectionId,
      filters: value === null ? rest : { ...rest, [key]: value },
    };
  });
}

/** How many Filters are set across the chosen Collections. */
export function filterCount(chosen: readonly CollectionSearch[]): number {
  return chosen.reduce(
    (count, { filters }) => count + Object.keys(filters).length,
    0,
  );
}
