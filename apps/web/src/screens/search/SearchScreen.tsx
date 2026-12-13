import { useBreakpointValue } from "@chakra-ui/react";
import { PageHeading } from "@nanite/components";
import { Search, type SearchContract, SearchContext } from "@nanite/features";
import { noFilters, type SearchFilters } from "@nanite/use-cases";
import { useCallback, useMemo } from "react";
import { useSearchesStore } from "../../state/searchesStoreContext";

/** The Search the page always shows. */
const searchId = "page";

/**
 * Searching the writings of the Fathers. Turns the `page` Search into the
 * Search contract. A new query clears the Filters; a Filter change searches
 * the same query again. An open Passage sits beside the results where there
 * is room for both (`lg` and wider), and over them below that.
 */
export function SearchScreen() {
  const store = useSearchesStore();
  const state = store.search(searchId);
  const { run, retry, loadMore, open, retryPassage, close } = store;
  const placement =
    useBreakpointValue<"beside" | "over">(
      { base: "over", lg: "beside" },
      // A client-only app: the first render can read the real width.
      { ssr: false },
    ) ?? "over";

  const { query } = state;
  const searchHere = useCallback(
    (text: string) => run(searchId, text, noFilters),
    [run],
  );
  const filterHere = useCallback(
    (filters: SearchFilters) => run(searchId, query, filters),
    [run, query],
  );
  const retryHere = useCallback(() => retry(searchId), [retry]);
  const loadMoreHere = useCallback(() => loadMore(searchId), [loadMore]);
  const openHere = useCallback(
    (passageId: string) => open(searchId, passageId),
    [open],
  );
  const retryPassageHere = useCallback(
    () => retryPassage(searchId),
    [retryPassage],
  );
  const closeHere = useCallback(() => close(searchId), [close]);

  const contract = useMemo<SearchContract>(
    () => ({
      state,
      search: searchHere,
      filter: filterHere,
      retry: retryHere,
      loadMore: loadMoreHere,
      open: openHere,
      retryPassage: retryPassageHere,
      close: closeHere,
    }),
    [
      state,
      searchHere,
      filterHere,
      retryHere,
      loadMoreHere,
      openHere,
      retryPassageHere,
      closeHere,
    ],
  );

  return (
    <>
      <PageHeading>Search</PageHeading>
      <SearchContext value={contract}>
        <Search headingLevel={2} placement={placement} />
      </SearchContext>
    </>
  );
}
