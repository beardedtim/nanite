import type {
  CollectionFilters,
  CollectionSearch,
  FacetOption,
  FilterDefinition,
  FilterValue,
  SearchOptions,
} from "@nanite/use-cases";

type ChoiceDefinition = Extract<FilterDefinition, { kind: "choice" }>;

const noFilters: CollectionFilters = {};

/** An option to list, and how deep it sits under its parents. */
interface ListedOption {
  readonly option: FacetOption;
  readonly depth: number;
}

/** What a range reads: "300–400", "from 300", "to 400", or "380" for one. */
function rangeText(from: number | null, to: number | null): string {
  if (from !== null && to !== null) {
    return from === to ? `${from}` : `${from}–${to}`;
  }
  return from === null ? `to ${to ?? ""}` : `from ${from}`;
}

/** The Filters set on one Collection; none when the Search does not list it. */
export function filtersOf(
  filters: readonly CollectionSearch[],
  collectionId: string,
): CollectionFilters {
  return (
    filters.find((each) => each.collectionId === collectionId)?.filters ??
    noFilters
  );
}

/**
 * The values a choice can take: the page's, or its fixed options when the
 * page has none for it.
 */
export function valuesOf(
  options: SearchOptions | null,
  collectionId: string,
  definition: ChoiceDefinition,
): readonly FacetOption[] {
  return options?.[collectionId]?.[definition.key] ?? definition.options ?? [];
}

/** What a chosen value reads: its option's label when known, else the value. */
export function labelOf(
  values: readonly FacetOption[],
  definition: ChoiceDefinition | undefined,
  value: string,
): string {
  const known =
    values.find((option) => option.value === value) ??
    definition?.options?.find((option) => option.value === value);
  return known?.label ?? value;
}

/**
 * The options to list, each child under its parent: an option whose parent
 * is not listed sits at the top. The chosen value comes last when no option
 * has it, so the select still shows what is chosen.
 */
export function listed(
  values: readonly FacetOption[],
  chosen: string | null,
  chosenLabel: string,
): readonly ListedOption[] {
  const all =
    chosen === null || values.some((option) => option.value === chosen)
      ? values
      : [...values, { value: chosen, label: chosenLabel, count: null }];
  const known = new Set(all.map((option) => option.value));
  const out: ListedOption[] = [];
  const seen = new Set<string>();
  const visit = (option: FacetOption, depth: number) => {
    if (seen.has(option.value)) {
      return;
    }
    seen.add(option.value);
    out.push({ option, depth });
    for (const child of all) {
      if (child.parent === option.value) {
        visit(child, depth + 1);
      }
    }
  };
  for (const option of all) {
    if (option.parent === undefined || !known.has(option.parent)) {
      visit(option, 0);
    }
  }
  return out;
}

/** What an option reads: its label, then its count when it has one. */
export function optionText(option: FacetOption): string {
  return option.count === null
    ? option.label
    : `${option.label} · ${option.count}`;
}

/** What a Filter's value reads on its chip. */
export function valueText(
  value: FilterValue,
  choiceLabel: (value: string) => string,
): string {
  switch (value.kind) {
    case "choice":
      return choiceLabel(value.value);
    case "range":
      return rangeText(value.from, value.to);
    case "text":
      return `“${value.value}”`;
    default:
      value satisfies never;
      return "";
  }
}

/** How many Filters are in force across the Search's Collections. */
export function countFilters(filters: readonly CollectionSearch[]): number {
  return filters.reduce(
    (total, each) => total + Object.keys(each.filters).length,
    0,
  );
}
