import type { SearchContract } from "@nanite/features";
import {
  type Collection,
  type CollectionSearch,
  everyCollection,
  type FilterValue,
  fitting,
  type PassageRef,
  unfiltered,
  withCollection,
  withFilter,
  withoutCollection,
} from "@nanite/use-cases";
import { useCallback, useMemo, useState } from "react";
import { useManifestStore } from "./manifestStoreContext";
import { useSearchesStore } from "./searchesStoreContext";

/** No Collections: the Manifest has not listed any, so Search is unavailable. */
const none: readonly Collection[] = [];

/**
 * The Search contract for the app's Search `searchId`, as every screen that
 * shows a Search builds it, over the Collections the Manifest lists.
 *
 * - A new Search covers every Collection. Before the first search, choosing
 *   Collections only changes what the first search will cover.
 * - A new query keeps the chosen Collections and clears their Filters; a
 *   Collection or Filter change searches the same query again.
 * - Collections the Manifest no longer lists, and Filters they no longer
 *   declare, are dropped before the next request. When none is left, the
 *   Search covers every Collection again.
 *
 * Each function keeps its identity while its inputs do, so the feature can
 * memoise on them.
 */
export function useSearchContract(searchId: string): SearchContract {
  const store = useSearchesStore();
  const collections = useManifestStore().state.manifest?.collections ?? none;
  const state = store.search(searchId);
  const { run, loadMore, open, retryPassage, close } = store;
  // What the first search will cover, while the User has chosen before it.
  const [draft, setDraft] = useState<readonly CollectionSearch[] | null>(null);

  const { query, collections: searched } = state;
  const chosen = useMemo(() => {
    const recorded =
      searched.length > 0 ? searched : (draft ?? everyCollection(collections));
    const kept = fitting(recorded, collections);
    return kept.length > 0 ? kept : everyCollection(collections);
  }, [searched, draft, collections]);

  /** Searches again with `next`, or only remembers it before the first search. */
  const choose = useCallback(
    (next: readonly CollectionSearch[]) => {
      if (query === "") {
        setDraft(next);
      } else {
        run(searchId, query, next);
      }
    },
    [run, searchId, query],
  );

  const search = useCallback(
    (text: string) => run(searchId, text, unfiltered(chosen)),
    [run, searchId, chosen],
  );
  const add = useCallback(
    (collectionId: string) =>
      choose(withCollection(chosen, collectionId, collections)),
    [choose, chosen, collections],
  );
  const remove = useCallback(
    (collectionId: string) => choose(withoutCollection(chosen, collectionId)),
    [choose, chosen],
  );
  const setFilter = useCallback(
    (collectionId: string, key: string, value: FilterValue | null) =>
      choose(withFilter(chosen, collectionId, key, value)),
    [choose, chosen],
  );
  const clearFilters = useCallback(
    () => choose(unfiltered(chosen)),
    [choose, chosen],
  );
  const retry = useCallback(
    () => run(searchId, query, chosen),
    [run, searchId, query, chosen],
  );
  const loadMoreHere = useCallback(
    () => loadMore(searchId),
    [loadMore, searchId],
  );
  const openHere = useCallback(
    (ref: PassageRef) => open(searchId, ref),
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
      collections,
      chosen,
      search,
      add,
      remove,
      setFilter,
      clearFilters,
      retry,
      loadMore: loadMoreHere,
      open: openHere,
      retryPassage: retryPassageHere,
      close: closeHere,
    }),
    [
      state,
      collections,
      chosen,
      search,
      add,
      remove,
      setFilter,
      clearFilters,
      retry,
      loadMoreHere,
      openHere,
      retryPassageHere,
      closeHere,
    ],
  );
}
