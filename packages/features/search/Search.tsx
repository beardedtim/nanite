import { Box, Grid, Stack, Text } from "@chakra-ui/react";
import type {
  PassageState,
  SearchFilters,
  SearchState,
} from "@nanite/use-cases";
import {
  FilterPicker,
  type FilterPickerContract,
  FilterPickerContext,
  PassageList,
  type PassageListContract,
  PassageListContext,
  PassagePanel,
  type PassagePanelContract,
  PassagePanelContext,
  SearchBox,
  type SearchBoxContract,
  SearchBoxContext,
} from "@nanite/widgets";
import { useCallback, useMemo, useState } from "react";
import { useSearch } from "./SearchContext";

/** The Passage the panel is showing or opening, or `null` when closed. */
function openPassageId(passage: PassageState): string | null {
  switch (passage.state) {
    case "closed":
      return null;
    case "open":
      return passage.passage.id;
    default:
      return passage.id;
  }
}

/** Whether any Filter is set. */
function isFiltered({ filters }: SearchState): boolean {
  return (
    filters.type !== null ||
    filters.author !== null ||
    filters.era !== null ||
    filters.tradition !== null
  );
}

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
 * Search the writings of the Fathers: the search box, the Filters once a
 * search has loaded, the results, and the Passage the User opens from them.
 */
export function Search({ placement, headingLevel }: SearchProps) {
  const { state, search, filter, retry, loadMore, open, retryPassage, close } =
    useSearch();
  const { query, filters, results, passage } = state;
  const filtered = isFiltered(state);
  const openId = openPassageId(passage);
  const facets = results.state === "idle" ? null : results.facets;

  const panelOpen = openId !== null;
  const covering = panelOpen && placement === "over";
  // The Passage the User has just closed, for the list to take them back to.
  const [returnTo, setReturnTo] = useState<string | null>(null);

  const openPassage = useCallback(
    (passageId: string) => {
      setReturnTo(null);
      open(passageId);
    },
    [open],
  );
  const closePassage = useCallback(() => {
    setReturnTo(openId);
    close();
  }, [openId, close]);
  // Over the results, the panel hides them, so a new search or Filter closes
  // it first: otherwise the User would see nothing change.
  const searchFor = useCallback(
    (text: string) => {
      if (covering) {
        close();
      }
      search(text);
    },
    [covering, close, search],
  );
  const filterBy = useCallback(
    (next: SearchFilters) => {
      if (covering) {
        close();
      }
      filter(next);
    },
    [covering, close, filter],
  );

  const searchBox = useMemo<SearchBoxContract>(
    () => ({ query, search: searchFor }),
    [query, searchFor],
  );
  const filterPicker = useMemo<FilterPickerContract | null>(
    () => (facets === null ? null : { filters, facets, filter: filterBy }),
    [filters, facets, filterBy],
  );
  const passageList = useMemo<PassageListContract>(
    () => ({
      query,
      filtered,
      results,
      openId,
      returnTo,
      open: openPassage,
      retry,
      loadMore,
    }),
    [query, filtered, results, openId, returnTo, openPassage, retry, loadMore],
  );
  const passagePanel = useMemo<PassagePanelContract>(
    () => ({ passage, retry: retryPassage, close: closePassage }),
    [passage, retryPassage, closePassage],
  );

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
      {results.state === "idle" ? (
        <Text color="fg.muted">
          Search the writings of the Church Fathers and the Desert Fathers.
        </Text>
      ) : null}
      {filterPicker === null ? null : (
        <FilterPickerContext value={filterPicker}>
          <FilterPicker />
        </FilterPickerContext>
      )}
      {body}
    </Stack>
  );
}
