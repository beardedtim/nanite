import { Field, Flex, NativeSelect } from "@chakra-ui/react";
import type {
  FacetOption,
  SearchFacets,
  SearchFilters,
} from "@nanite/use-cases";
import { type ChangeEvent, useCallback } from "react";
import { useFilterPicker } from "./FilterPickerContext";

/** One Filter: its label, the option for "any", and where its values are. */
interface FilterKind {
  readonly key: keyof SearchFilters;
  readonly facet: keyof SearchFacets;
  readonly label: string;
  readonly any: string;
}

const filterKinds: readonly FilterKind[] = [
  { key: "type", facet: "types", label: "Type", any: "Any type" },
  { key: "author", facet: "authors", label: "Author", any: "Any author" },
  { key: "era", facet: "eras", label: "Era", any: "Any era" },
  {
    key: "tradition",
    facet: "traditions",
    label: "Tradition",
    any: "Any tradition",
  },
];

/**
 * The values to offer: the facets, plus the chosen value when the facets no
 * longer have it, shown as its value, so the select still shows what is
 * chosen.
 */
function optionsFor(
  values: readonly FacetOption[],
  chosen: string | null,
): readonly FacetOption[] {
  return chosen === null || values.some((option) => option.value === chosen)
    ? values
    : [...values, { value: chosen, label: chosen, count: null }];
}

/** What an option reads: its label, then its count when it has one. */
function textOf(option: FacetOption): string {
  return option.count === null
    ? option.label
    : `${option.label} · ${option.count}`;
}

function FilterSelect({
  kind,
  filters,
  values,
  filter,
}: {
  readonly kind: FilterKind;
  readonly filters: SearchFilters;
  readonly values: readonly FacetOption[];
  readonly filter: (filters: SearchFilters) => void;
}) {
  const chosen = filters[kind.key];
  const handleChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => {
      const { value } = event.currentTarget;
      filter({ ...filters, [kind.key]: value === "" ? null : value });
    },
    [filter, filters, kind.key],
  );

  return (
    <Field.Root flex="1" gap="1" minWidth="10rem">
      <Field.Label color="fg.muted" fontSize="sm" fontWeight="semibold">
        {kind.label}
      </Field.Label>
      <NativeSelect.Root size="sm">
        <NativeSelect.Field onChange={handleChange} value={chosen ?? ""}>
          <option value="">{kind.any}</option>
          {optionsFor(values, chosen).map((option) => (
            <option key={option.value} value={option.value}>
              {textOf(option)}
            </option>
          ))}
        </NativeSelect.Field>
        <NativeSelect.Indicator />
      </NativeSelect.Root>
    </Field.Root>
  );
}

/**
 * The Filters on a Search: one select each for type, author, era and
 * tradition, offering the values found in the query's matches, with their
 * counts. A Filter with no values to offer and none chosen is left out.
 * Picking one searches again at once.
 */
export function FilterPicker() {
  const { filters, facets, filter } = useFilterPicker();
  const shown = filterKinds.filter(
    (kind) => facets[kind.facet].length > 0 || filters[kind.key] !== null,
  );
  return (
    <Flex gap="3" wrap="wrap">
      {shown.map((kind) => (
        <FilterSelect
          filter={filter}
          filters={filters}
          key={kind.key}
          kind={kind}
          values={facets[kind.facet]}
        />
      ))}
    </Flex>
  );
}
