import { Box, Grid, Stack, Text } from "@chakra-ui/react";
import type {
  Collection,
  CollectionSearch,
  FilterValue,
  PassageRef,
  PassageState,
} from "@nanite/use-cases";
import {
  CollectionPicker,
  CollectionPickerContext,
  type CollectionPickerContract,
  FilterChips,
  FilterPanel,
  FilterPanelContext,
  type FilterPanelContract,
  PassageList,
  PassageListContext,
  type PassageListContract,
  PassagePanel,
  PassagePanelContext,
  type PassagePanelContract,
  SearchBox,
  SearchBoxContext,
  type SearchBoxContract,
} from "@nanite/widgets";
import { useCallback, useMemo, useState } from "react";
import { useSearch } from "./SearchContext";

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
  const {
    state,
    collections,
    chosen,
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
  } = useSearch();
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

  const openPassage = useCallback(
    (ref: PassageRef) => {
      setReturnTo(null);
      open(ref);
    },
    [open],
  );
  const closePassage = useCallback(() => {
    setReturnTo(openRef);
    close();
  }, [openRef, close]);
  // Over the results, the panel hides them, so a new search, Collection or
  // Filter closes it first: otherwise the User would see nothing change.
  const closingFirst = useCallback(
    <Args extends unknown[]>(change: (...args: Args) => void) =>
      (...args: Args) => {
        if (covering) {
          close();
        }
        change(...args);
      },
    [covering, close],
  );
  const searchFor = useMemo(() => closingFirst(search), [closingFirst, search]);
  const addCollection = useMemo(() => closingFirst(add), [closingFirst, add]);
  const removeCollection = useMemo(
    () => closingFirst(remove),
    [closingFirst, remove],
  );
  const filterBy = useMemo(
    () =>
      closingFirst(
        (collectionId: string, key: string, value: FilterValue | null) =>
          setFilter(collectionId, key, value),
      ),
    [closingFirst, setFilter],
  );
  const clearAll = useMemo(
    () => closingFirst(clearFilters),
    [closingFirst, clearFilters],
  );

  const searchBox = useMemo<SearchBoxContract>(
    () => ({ query, search: searchFor }),
    [query, searchFor],
  );
  const collectionPicker = useMemo<CollectionPickerContract>(
    () => ({
      collections,
      chosen: chosen.map(({ collectionId }) => collectionId),
      add: addCollection,
      remove: removeCollection,
    }),
    [collections, chosen, addCollection, removeCollection],
  );
  const filterPanel = useMemo<FilterPanelContract>(
    () => ({
      collections: covered,
      filters: chosen,
      options,
      setFilter: filterBy,
      clear: clearAll,
    }),
    [covered, chosen, options, filterBy, clearAll],
  );
  const passageList = useMemo<PassageListContract>(
    () => ({
      query,
      filtered,
      results,
      collectionLabels: labels,
      openRef,
      returnTo,
      open: openPassage,
      retry,
      loadMore,
    }),
    [
      query,
      filtered,
      results,
      labels,
      openRef,
      returnTo,
      openPassage,
      retry,
      loadMore,
    ],
  );
  const passagePanel = useMemo<PassagePanelContract>(
    () => ({
      passage,
      collectionLabel: openLabel,
      retry: retryPassage,
      close: closePassage,
    }),
    [passage, openLabel, retryPassage, closePassage],
  );

  if (collections.length === 0) {
    return <Text color="fg.muted">Search is unavailable right now.</Text>;
  }

  const list = (
    <PassageListContext value={passageList}>
      <PassageList />
    </PassageListContext>
  );
  const panel = (
    <PassagePanelContext value={passagePanel}>
      <PassagePanel headingLevel={headingLevel} />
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
        <SearchBox />
      </SearchBoxContext>
      <CollectionPickerContext value={collectionPicker}>
        <CollectionPicker />
      </CollectionPickerContext>
      {results.state === "idle" ? (
        <Text color="fg.muted">
          Search {listing.format(covered.map(({ label }) => label))}.
        </Text>
      ) : null}
      <FilterPanelContext value={filterPanel}>
        <FilterPanel />
        <FilterChips />
      </FilterPanelContext>
      {body}
    </Stack>
  );
}
