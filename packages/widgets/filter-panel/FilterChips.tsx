import { Button, Flex, List, Tag } from "@chakra-ui/react";
import type {
  Collection,
  CollectionSearch,
  FilterValue,
  SearchOptions,
} from "@nanite/use-cases";
import { useCallback } from "react";
import { useFilterPanel, useFilterPanelActions } from "./FilterPanelContext";
import { labelOf, valuesOf, valueText } from "./filterText";

/** One Filter in force, as its chip reads. */
interface Chip {
  readonly collectionId: string;
  readonly key: string;
  readonly text: string;
}

/** The chips for every Filter in force, in the Search's order. */
function chipsOf(
  collections: readonly Collection[],
  filters: readonly CollectionSearch[],
  options: SearchOptions | null,
): readonly Chip[] {
  const several = collections.length > 1;
  return filters.flatMap(({ collectionId, filters: set }) => {
    const collection = collections.find((each) => each.id === collectionId);
    const prefix = several ? `${collection?.label ?? collectionId} · ` : "";
    return Object.entries(set).map(([key, value]: [string, FilterValue]) => {
      const definition = collection?.filters.find((each) => each.key === key);
      const choice = definition?.kind === "choice" ? definition : undefined;
      const values =
        choice === undefined ? [] : valuesOf(options, collectionId, choice);
      const shown = valueText(value, (chosen) =>
        labelOf(values, choice, chosen),
      );
      return {
        collectionId,
        key,
        text: `${prefix}${definition?.label ?? key}: ${shown}`,
      };
    });
  });
}

/** One chip: what the Filter is set to, and a button that clears it. */
function FilterChip({
  chip,
  setFilter,
}: {
  readonly chip: Chip;
  readonly setFilter: (
    collectionId: string,
    key: string,
    value: FilterValue | null,
  ) => void;
}) {
  const handleRemove = useCallback(() => {
    setFilter(chip.collectionId, chip.key, null);
  }, [chip.collectionId, chip.key, setFilter]);
  return (
    <List.Item>
      <Tag.Root borderRadius="full" size="lg">
        <Tag.Label>{chip.text}</Tag.Label>
        <Tag.EndElement>
          <Tag.CloseTrigger
            aria-label={`Remove ${chip.text}`}
            onClick={handleRemove}
          />
        </Tag.EndElement>
      </Tag.Root>
    </List.Item>
  );
}

/**
 * The Filters in force, above the results: one chip each, naming its
 * Collection when the Search covers several, each with a button to remove
 * it, then Clear filters. Shows nothing while no Filter is set.
 */
export function FilterChips() {
  const { collections, filters, options } = useFilterPanel();
  const { setFilter, clear } = useFilterPanelActions();
  const chips = chipsOf(collections, filters, options);
  if (chips.length === 0) {
    return null;
  }
  return (
    <Flex align="center" gap="2" wrap="wrap">
      {/* Safari drops list semantics when list-style is none; say it twice. */}
      <List.Root
        aria-label="Filters in force"
        display="flex"
        flexWrap="wrap"
        gap="2"
        listStyleType="none"
        role="list"
      >
        {chips.map((chip) => (
          <FilterChip
            chip={chip}
            key={`${chip.collectionId}/${chip.key}`}
            setFilter={setFilter}
          />
        ))}
      </List.Root>
      <Button onClick={clear} size="xs" variant="ghost">
        Clear filters
      </Button>
    </Flex>
  );
}
