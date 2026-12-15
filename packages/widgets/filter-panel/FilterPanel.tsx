import {
  Badge,
  Box,
  Button,
  Drawer,
  Heading,
  Portal,
  Stack,
  Text,
} from "@chakra-ui/react";
import type {
  Collection,
  CollectionFilters,
  FilterDefinition,
  FilterValue,
  SearchOptions,
} from "@nanite/use-cases";
import { useCallback, useId, useState } from "react";
import { useFilterPanel, useFilterPanelActions } from "./FilterPanelContext";
import { ChoiceFilter, RangeFilter, TextFilter } from "./filterControls";
import { countFilters, filtersOf, valuesOf } from "./filterText";

/** The control for one Filter; nothing for a choice with nothing to offer. */
function FilterControl({
  collectionId,
  definition,
  value,
  options,
  setValue,
}: {
  readonly collectionId: string;
  readonly definition: FilterDefinition;
  readonly value: FilterValue | undefined;
  readonly options: SearchOptions | null;
  readonly setValue: (key: string, value: FilterValue | null) => void;
}) {
  switch (definition.kind) {
    case "choice":
      return (
        <ChoiceFilter
          definition={definition}
          setValue={setValue}
          value={value}
          values={valuesOf(options, collectionId, definition)}
        />
      );
    case "range":
      return (
        <RangeFilter
          definition={definition}
          setValue={setValue}
          value={value}
        />
      );
    case "text":
      return (
        <TextFilter definition={definition} setValue={setValue} value={value} />
      );
    default:
      definition satisfies never;
      return null;
  }
}

/** Whether a Filter has a control: a choice needs options or a value. */
function isShown(
  collectionId: string,
  definition: FilterDefinition,
  filters: CollectionFilters,
  options: SearchOptions | null,
): boolean {
  return (
    definition.kind !== "choice" ||
    filters[definition.key]?.kind === "choice" ||
    valuesOf(options, collectionId, definition).length > 0
  );
}

/** One Collection's Filters, under its label. */
function CollectionSection({
  collection,
  filters,
  options,
  setFilter,
}: {
  readonly collection: Collection;
  readonly filters: CollectionFilters;
  readonly options: SearchOptions | null;
  readonly setFilter: (
    collectionId: string,
    key: string,
    value: FilterValue | null,
  ) => void;
}) {
  const headingId = useId();
  const setValue = useCallback(
    (key: string, value: FilterValue | null) => {
      setFilter(collection.id, key, value);
    },
    [collection.id, setFilter],
  );
  const shown = collection.filters.filter((definition) =>
    isShown(collection.id, definition, filters, options),
  );

  return (
    <Box aria-labelledby={headingId} as="section">
      <Stack gap="3">
        <Heading as="h3" id={headingId} size="md">
          {collection.label}
        </Heading>
        {shown.length === 0 ? (
          <Text color="fg.muted" fontSize="sm">
            No filters for {collection.label}.
          </Text>
        ) : (
          shown.map((definition) => (
            <FilterControl
              collectionId={collection.id}
              definition={definition}
              key={definition.key}
              options={options}
              setValue={setValue}
              value={filters[definition.key]}
            />
          ))
        )}
      </Stack>
    </Box>
  );
}

/**
 * The Filters on a Search: a Filters button showing how many are in force,
 * opening a drawer with a section per Collection the Search covers, and a
 * control per Filter it offers. A choice applies at once; a range or text
 * applies on Enter or Apply, and what was not applied is dropped on close.
 * Hidden when no Collection the Search covers offers a Filter.
 */
export function FilterPanel() {
  const { collections, filters, options } = useFilterPanel();
  const { setFilter } = useFilterPanelActions();
  const [open, setOpen] = useState(false);
  const handleOpenChange = useCallback((details: { open: boolean }) => {
    setOpen(details.open);
  }, []);

  if (collections.every((collection) => collection.filters.length === 0)) {
    return null;
  }
  const count = countFilters(filters);
  return (
    <Drawer.Root
      lazyMount={true}
      onOpenChange={handleOpenChange}
      open={open}
      placement="end"
      unmountOnExit={true}
    >
      <Drawer.Trigger asChild={true}>
        <Button
          aria-label={count === 0 ? "Filters" : `Filters, ${count} in force`}
          size="sm"
          variant="outline"
        >
          Filters
          {count === 0 ? null : <Badge variant="solid">{count}</Badge>}
        </Button>
      </Drawer.Trigger>
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content>
            <Drawer.Header>
              <Drawer.Title>Filters</Drawer.Title>
            </Drawer.Header>
            <Drawer.Body>
              <Stack gap="6">
                {collections.map((collection) => (
                  <CollectionSection
                    collection={collection}
                    filters={filtersOf(filters, collection.id)}
                    key={collection.id}
                    options={options}
                    setFilter={setFilter}
                  />
                ))}
              </Stack>
            </Drawer.Body>
            <Drawer.Footer>
              <Drawer.ActionTrigger asChild={true}>
                <Button>Done</Button>
              </Drawer.ActionTrigger>
            </Drawer.Footer>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}
