import { useStableActions } from "@nanite/components";
import type { SearchActions, SearchContract } from "@nanite/features";
import {
  type Collection,
  type CollectionSearch,
  everyCollection,
  fitting,
  unfiltered,
  withCollection,
  withFilter,
  withoutCollection,
} from "@nanite/use-cases";
import { useMemo, useState } from "react";
import { useManifestStore } from "./manifestStoreContext";
import { useSearchesStore } from "./searchesStoreContext";

/** No Collections: the Manifest has not listed any, so Search is unavailable. */
const none: readonly Collection[] = [];

/**
 * The Search contract for the app's Search `searchId`, as every screen that
 * shows a Search builds it, over the Collections the Manifest lists: its
 * state, and its actions.
 *
 * - A new Search covers every Collection. Before the first search, choosing
 *   Collections only changes what the first search will cover.
 * - A new query keeps the chosen Collections and clears their Filters; a
 *   Collection or Filter change searches the same query again.
 * - Collections the Manifest no longer lists, and Filters they no longer
 *   declare, are dropped before the next request. When none is left, the
 *   Search covers every Collection again.
 *
 * The state keeps its identity while its inputs do, so the feature can
 * memoise on it. The actions keep theirs for as long as the caller is
 * mounted, and act on the Search as it is when they are called.
 */
export function useSearchContract(searchId: string): {
  readonly state: SearchContract;
  readonly actions: SearchActions;
} {
  const store = useSearchesStore();
  const collections = useManifestStore().state.manifest?.collections ?? none;
  const search = store.search(searchId);
  const { run, loadMore, open, retryPassage, close } = store;
  // What the first search will cover, while the User has chosen before it.
  const [draft, setDraft] = useState<readonly CollectionSearch[] | null>(null);

  const { query, collections: searched } = search;
  const chosen = useMemo(() => {
    const recorded =
      searched.length > 0 ? searched : (draft ?? everyCollection(collections));
    const kept = fitting(recorded, collections);
    return kept.length > 0 ? kept : everyCollection(collections);
  }, [searched, draft, collections]);

  /** Searches again with `next`, or only remembers it before the first search. */
  const choose = (next: readonly CollectionSearch[]) => {
    if (query === "") {
      setDraft(next);
    } else {
      run(searchId, query, next);
    }
  };

  const state = useMemo<SearchContract>(
    () => ({ state: search, collections, chosen }),
    [search, collections, chosen],
  );
  const actions = useStableActions<SearchActions>({
    search: (text) => run(searchId, text, unfiltered(chosen)),
    add: (collectionId) =>
      choose(withCollection(chosen, collectionId, collections)),
    remove: (collectionId) => choose(withoutCollection(chosen, collectionId)),
    setFilter: (collectionId, key, value) =>
      choose(withFilter(chosen, collectionId, key, value)),
    clearFilters: () => choose(unfiltered(chosen)),
    retry: () => run(searchId, query, chosen),
    loadMore: () => loadMore(searchId),
    open: (ref) => open(searchId, ref),
    retryPassage: () => retryPassage(searchId),
    close: () => close(searchId),
  });
  return { state, actions };
}
