import type { FacetOption, FilterValue } from "@nanite/use-cases";
import type {
  CorpusPassage,
  InMemoryCollection,
  InMemoryFilter,
} from "./inMemoryCollection";

/** Counts each value once per Passage, in the order first seen. */
function counted(
  valuesOf: readonly (readonly string[])[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const values of valuesOf) {
    for (const value of new Set(values)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return counts;
}

function flatOptions(values: readonly (string | null)[]): FacetOption[] {
  const present = values.map((value) => (value === null ? [] : [value]));
  return [...counted(present)].map(([value, count]) => ({
    value,
    label: value,
    count,
  }));
}

/** Each family, counted over the traditions under it, followed by those traditions. */
function traditionOptions(
  collection: InMemoryCollection,
  passages: readonly CorpusPassage[],
): FacetOption[] {
  const familyOf = (tradition: string) => collection.families?.get(tradition);
  const traditions = counted(passages.map((passage) => passage.traditions));
  const families = counted(
    passages.map((passage) =>
      passage.traditions.flatMap((tradition) => familyOf(tradition) ?? []),
    ),
  );
  const listed: FacetOption[] = [];
  for (const [value, count] of traditions) {
    const family = familyOf(value);
    if (family === undefined) {
      listed.push({ value, label: value, count });
    } else if (!listed.some((option) => option.value === family)) {
      listed.push({
        value: family,
        label: family,
        count: families.get(family) ?? 0,
      });
      for (const [child, childCount] of traditions) {
        if (familyOf(child) === family) {
          listed.push({
            value: child,
            label: child,
            count: childCount,
            parent: family,
          });
        }
      }
    }
  }
  return listed;
}

/** Whether `value` is one `filter` takes: as the use-cases' `fits`. */
export function fits(filter: InMemoryFilter, value: FilterValue): boolean {
  if (filter.kind !== value.kind) {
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

/** Whether a Passage of `collection` has what `filter`, set to `value`, asks. */
export function passes(
  collection: InMemoryCollection,
  passage: CorpusPassage,
  filter: InMemoryFilter,
  value: FilterValue,
): boolean {
  switch (value.kind) {
    case "choice":
      if (filter.key === "author") {
        return passage.author === value.value;
      }
      if (filter.key === "era") {
        return passage.era === value.value;
      }
      return passage.traditions.some(
        (tradition) =>
          tradition === value.value ||
          collection.families?.get(tradition) === value.value,
      );
    case "range":
      return (
        passage.year !== null &&
        (value.from === null || passage.year >= value.from) &&
        (value.to === null || passage.year <= value.to)
      );
    case "text":
      return (
        passage.work
          ?.toLowerCase()
          .includes(value.value.trim().toLowerCase()) === true
      );
    default:
      value satisfies never;
      return false;
  }
}

/** Each value of a choice Filter among `passages`, counted. */
export function optionsFor(
  collection: InMemoryCollection,
  key: "author" | "era" | "tradition",
  passages: readonly CorpusPassage[],
): FacetOption[] {
  if (key === "tradition") {
    return traditionOptions(collection, passages);
  }
  return flatOptions(passages.map((passage) => passage[key]));
}
