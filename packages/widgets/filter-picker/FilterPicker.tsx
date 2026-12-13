import { Field, Flex, NativeSelect } from "@chakra-ui/react";
import type { SearchFacets, SearchFilters } from "@nanite/use-cases";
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
  { key: "author", facet: "authors", label: "Author", any: "Any author" },
  { key: "era", facet: "eras", label: "Era", any: "Any era" },
  { key: "sect", facet: "sects", label: "Sect", any: "Any sect" },
];

/**
 * The values to offer: the facets, plus the chosen value when the facets no
 * longer have it, so the select still shows what is chosen.
 */
function optionsFor(
  values: readonly string[],
  chosen: string | null,
): readonly string[] {
  return chosen === null || values.includes(chosen)
    ? values
    : [...values, chosen];
}

function FilterSelect({
  kind,
  filters,
  values,
  filter,
}: {
  readonly kind: FilterKind;
  readonly filters: SearchFilters;
  readonly values: readonly string[];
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
          {optionsFor(values, chosen).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </NativeSelect.Field>
        <NativeSelect.Indicator />
      </NativeSelect.Root>
    </Field.Root>
  );
}

/**
 * The Filters on a Search: one select each for author, era and sect, offering
 * the values found in the query's matches. Picking one searches again at once.
 */
export function FilterPicker() {
  const { filters, facets, filter } = useFilterPicker();
  return (
    <Flex gap="3" wrap="wrap">
      {filterKinds.map((kind) => (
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
