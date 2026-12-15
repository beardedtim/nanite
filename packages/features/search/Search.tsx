import { Box, Grid, Stack, Text } from "@chakra-ui/react";
import { useStableActions } from "@nanite/components";
import type {
  Collection,
  CollectionSearch,
  PassageRef,
  PassageState,
} from "@nanite/use-cases";
import {
  CollectionPicker,
  type CollectionPickerActions,
  CollectionPickerActionsContext,
  CollectionPickerContext,
  type CollectionPickerContract,
  FilterChips,
  FilterPanel,
  type FilterPanelActions,
  FilterPanelActionsContext,
  FilterPanelContext,
  type FilterPanelContract,
  PassageList,
  type PassageListActions,
  PassageListActionsContext,
  PassageListContext,
  type PassageListContract,
  PassagePanel,
  type PassagePanelActions,
  PassagePanelActionsContext,
  PassagePanelContext,
  type PassagePanelContract,
  SearchBox,
  type SearchBoxActions,
  SearchBoxActionsContext,
  SearchBoxContext,
  type SearchBoxContract,
} from "@nanite/widgets";
import { useMemo, useState } from "react";
import { useSearch, useSearchActions } from "./SearchContext";

/** The Passage the panel is showing or opening, or `null` when closed. */
function openPassageRef(passage: PassageState): PassageRef | null {
  switch (passage.state) {
    case "closed":
      return null;
    case "open":
      return passage.passage.ref;
    default:
      return passage.ref;
  }
}

/** Whether any Filter is set on any chosen Collection. */
function isFiltered(chosen: readonly CollectionSearch[]): boolean {
  return chosen.some(({ filters }) => Object.keys(filters).length > 0);
}

/** The chosen Collections' definitions, in the order they are chosen. */
function chosenCollections(
  collections: readonly Collection[],
  chosen: readonly CollectionSearch[],
): readonly Collection[] {
  return chosen.flatMap(
    ({ collectionId }) =>
      collections.find(({ id }) => id === collectionId) ?? [],
  );
}

/** "A", "A and B", "A, B and C". */
const listing = new Intl.ListFormat("en", {
  style: "long",
  type: "conjunction",
});

export interface SearchProps {
  /**
   * Where an open Passage goes: `"beside"` the results, with both in view, or
   * `"over"` them, in their place until it is closed. The parent chooses, for
   * the room it has.
   */
  readonly placement: "beside" | "over";
  /** The level of the Passage's title, under the heading Search sits in. */
  readonly headingLevel: 2 | 3;
}

/**
 * Search the Collections the Manifest lists: the search box, the Collections
 * to search, the Filters of each, the results, and the Passage the User
 * opens from them. With no Collections, Search is unavailable.
 */
export function Search({ placement, headingLevel }: SearchProps) {
  const { state, collections, chosen } = useSearch();
  const {
    search,
    add,
    remove,
    setFilter,
    clearFilters,
    retry,
    loadMore,
    open,
    retryPassage,
    close,
  } = useSearchActions();
  const { query, results, passage } = state;
  const filtered = isFiltered(chosen);
  const openRef = openPassageRef(passage);
  const options = results.state === "idle" ? null : results.options;
  const covered = useMemo(
    () => chosenCollections(collections, chosen),
    [collections, chosen],
  );
  // Each Passage names its Collection only when the Search covers several.
  const labels = useMemo<Readonly<Record<string, string>> | null>(
    () =>
      covered.length > 1
        ? Object.fromEntries(covered.map(({ id, label }) => [id, label]))
        : null,
    [covered],
  );
  const openLabel =
    labels === null || openRef === null
      ? null
      : (labels[openRef.collectionId] ?? null);

  const panelOpen = openRef !== null;
  const covering = panelOpen && placement === "over";
  // The Passage the User has just closed, for the list to take them back to.
  const [returnTo, setReturnTo] = useState<PassageRef | null>(null);

  // Over the results, the panel hides them, so a new search, Collection or
  // Filter closes it first: otherwise the User would see nothing change.
  const closingFirst =
    <Args extends unknown[]>(change: (...args: Args) => void) =>
    (...args: Args) => {
      if (covering) {
        close();
      }
      change(...args);
    };

  const searchBox = useMemo<SearchBoxContract>(() => ({ query }), [query]);
  const searchBoxActions = useStableActions<SearchBoxActions>({
    search: closingFirst(search),
  });
  const collectionPicker = useMemo<CollectionPickerContract>(
    () => ({
      collections,
      chosen: chosen.map(({ collectionId }) => collectionId),
    }),
    [collections, chosen],
  );
  const collectionPickerActions = useStableActions<CollectionPickerActions>({
    add: closingFirst(add),
    remove: closingFirst(remove),
  });
  const filterPanel = useMemo<FilterPanelContract>(
    () => ({ collections: covered, filters: chosen, options }),
    [covered, chosen, options],
  );
  const filterPanelActions = useStableActions<FilterPanelActions>({
    setFilter: closingFirst(setFilter),
    clear: closingFirst(clearFilters),
  });
  const passageList = useMemo<PassageListContract>(
    () => ({
      query,
      filtered,
      results,
      collectionLabels: labels,
      openRef,
      returnTo,
    }),
    [query, filtered, results, labels, openRef, returnTo],
  );
  const passageListActions = useStableActions<PassageListActions>({
    open: (ref) => {
      setReturnTo(null);
      open(ref);
    },
    retry,
    loadMore,
  });
  const passagePanel = useMemo<PassagePanelContract>(
    () => ({ passage, collectionLabel: openLabel }),
    [passage, openLabel],
  );
  const passagePanelActions = useStableActions<PassagePanelActions>({
    retry: retryPassage,
    close: () => {
      setReturnTo(openRef);
      close();
    },
  });

  if (collections.length === 0) {
    return <Text color="fg.muted">Search is unavailable right now.</Text>;
  }

  const list = (
    <PassageListContext value={passageList}>
      <PassageListActionsContext value={passageListActions}>
        <PassageList />
      </PassageListActionsContext>
    </PassageListContext>
  );
  const panel = (
    <PassagePanelContext value={passagePanel}>
      <PassagePanelActionsContext value={passagePanelActions}>
        <PassagePanel headingLevel={headingLevel} />
      </PassagePanelActionsContext>
    </PassagePanelContext>
  );

  // The list keeps its place in the tree as the panel opens beside it, so
  // the button the User pressed keeps its place too. Beside the list, the
  // panel sticks to the top of the view, so a Passage opened far down the
  // results is in view, and scrolls on its own when it is long.
  const body = covering ? (
    panel
  ) : (
    <Grid
      alignItems="start"
      gap="6"
      templateColumns={
        panelOpen ? "minmax(0, 2fr) minmax(0, 3fr)" : "minmax(0, 1fr)"
      }
    >
      {list}
      {panelOpen ? (
        <Box
          maxHeight="calc(100dvh - 2rem)"
          overflowY="auto"
          position="sticky"
          top="4"
        >
          {panel}
        </Box>
      ) : null}
    </Grid>
  );

  return (
    <Stack gap="5">
      <SearchBoxContext value={searchBox}>
        <SearchBoxActionsContext value={searchBoxActions}>
          <SearchBox />
        </SearchBoxActionsContext>
      </SearchBoxContext>
      <CollectionPickerContext value={collectionPicker}>
        <CollectionPickerActionsContext value={collectionPickerActions}>
          <CollectionPicker />
        </CollectionPickerActionsContext>
      </CollectionPickerContext>
      {results.state === "idle" ? (
        <Text color="fg.muted">
          Search {listing.format(covered.map(({ label }) => label))}.
        </Text>
      ) : null}
      <FilterPanelContext value={filterPanel}>
        <FilterPanelActionsContext value={filterPanelActions}>
          <FilterPanel />
          <FilterChips />
        </FilterPanelActionsContext>
      </FilterPanelContext>
      {body}
    </Stack>
  );
}
