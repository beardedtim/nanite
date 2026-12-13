import type { SearchContract } from "@nanite/features";
import { noFilters, type SearchFilters } from "@nanite/use-cases";
import { useCallback, useMemo } from "react";
import { useSearchesStore } from "./searchesStoreContext";

/**
 * The Search contract for the app's Search `searchId`, as every screen that
 * shows a Search builds it. A new query clears the Filters; a Filter change
 * searches the same query again. Each function keeps its identity while the
 * store and `searchId` do (and `filter` while the query does), so the feature
 * can memoise on them.
 */
export function useSearchContract(searchId: string): SearchContract {
  const store = useSearchesStore();
  const state = store.search(searchId);
  const { run, retry, loadMore, open, retryPassage, close } = store;

  const { query } = state;
  const search = useCallback(
    (text: string) => run(searchId, text, noFilters),
    [run, searchId],
  );
  const filter = useCallback(
    (filters: SearchFilters) => run(searchId, query, filters),
    [run, searchId, query],
  );
  const retryHere = useCallback(() => retry(searchId), [retry, searchId]);
  const loadMoreHere = useCallback(
    () => loadMore(searchId),
    [loadMore, searchId],
  );
  const openHere = useCallback(
    (passageId: string) => open(searchId, passageId),
    [open, searchId],
  );
  const retryPassageHere = useCallback(
    () => retryPassage(searchId),
    [retryPassage, searchId],
  );
  const closeHere = useCallback(() => close(searchId), [close, searchId]);

  return useMemo<SearchContract>(
    () => ({
      state,
      search,
      filter,
      retry: retryHere,
      loadMore: loadMoreHere,
      open: openHere,
      retryPassage: retryPassageHere,
      close: closeHere,
    }),
    [
      state,
      search,
      filter,
      retryHere,
      loadMoreHere,
      openHere,
      retryPassageHere,
      closeHere,
    ],
  );
}
