import {
  type CollectionSearch,
  closePassage,
  forgetSearch,
  type IdGenerator,
  initialSearchesState,
  loadMorePassages,
  openPassage,
  type PassageRef,
  runSearch,
  type SearchApi,
  type SearchEvent,
  type SearchesState,
  type SearchRequests,
  type SearchState,
  searchesReducer,
  searchIn,
} from "@nanite/use-cases";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { drain } from "./drain";

/** A kind of request a Search makes: a first page, more, or a Passage. */
type RequestKind = keyof SearchRequests;

const initialWorkspace: WorkspaceState = { launch: null, closed: false };

/**
 * The Workspace beside the Assistant's Chat: the current Launch, by its key,
 * and whether the User closed it. Its Search is `launchSearchId(launch)`.
 */
interface WorkspaceState {
  /** The key of the Launch the Workspace shows, or `null` before the first. */
  readonly launch: string | null;
  /** Whether the User closed the Workspace; the next Launch opens it again. */
  readonly closed: boolean;
}

/** The ID of the Search a Launch with this key starts. */
export function launchSearchId(key: string): string {
  return `launch:${key}`;
}

/** The adapters the Search use-cases run on. */
export interface SearchesAdapters {
  readonly search: SearchApi;
  readonly ids: IdGenerator;
}

/** The app's Searches: what the reducer holds, and how to change them. */
export interface SearchesStore {
  /** The Search with this ID; one not seen yet is idle, with nothing open. */
  readonly search: (id: string) => SearchState;
  /** Searches `collections`, each with its Filters, for the first page of `query`. */
  readonly run: (
    id: string,
    query: string,
    collections: readonly CollectionSearch[],
  ) => void;
  /** Loads the next page, when the results have one. Also retries a failed Load more. */
  readonly loadMore: (id: string) => void;
  /** Runs the last query and Collections, with their Filters, again. */
  readonly retry: (id: string) => void;
  readonly open: (id: string, ref: PassageRef) => void;
  /** Opens again the Passage that failed to open. */
  readonly retryPassage: (id: string) => void;
  /** Closes the open Passage, and drops an open still in flight. */
  readonly close: (id: string) => void;
  /** The Workspace: which Launch it shows, and whether it is closed. */
  readonly workspace: () => WorkspaceState;
  /**
   * Shows the Launch `key` in the Workspace, searching `query` in
   * `collections`, and opens the Workspace. Does nothing when `key` is already the
   * current Launch. Otherwise the previous Launch's Search is forgotten and
   * its requests aborted.
   */
  readonly launch: (
    key: string,
    query: string,
    collections: readonly CollectionSearch[],
  ) => void;
  /** Closes the Workspace until the next Launch. */
  readonly closeWorkspace: () => void;
}

/**
 * Holds every Search and runs the Search use-cases on `adapters`.
 *
 * - Events fold through `searchesReducer` into a ref at once, and into React
 *   state at most once per animation frame. Members read the ref, so `close`
 *   followed at once by `run` sees the Passage closed.
 * - One `AbortController` per Search per kind of request. A newer request
 *   aborts the older of its kind; a new search also aborts a Load more of the
 *   results it replaces. Each call draws a new `requestId`, and the reducer
 *   applies only the latest's outcome.
 * - The Workspace holds one Launch's Search at a time; a new Launch forgets
 *   the one before, aborting its requests.
 * - Unmounting aborts every request and cancels a pending frame.
 *
 * `adapters` are fixed for the lifetime of the component: the first ones are
 * kept and later ones ignored.
 */
export function useSearchesState(adapters: SearchesAdapters): SearchesStore {
  const [ports] = useState(adapters);
  const current = useRef<SearchesState>(initialSearchesState);
  const [state, setState] = useState<SearchesState>(initialSearchesState);
  const [controllers] = useState(
    () => new Map<string, Map<RequestKind, AbortController>>(),
  );
  // The frame that will copy `current` into `state`, while one is pending.
  const pendingFrame = useRef<number | null>(null);

  const fold = useCallback((event: SearchEvent) => {
    current.current = searchesReducer(current.current, event);
    if (pendingFrame.current === null) {
      pendingFrame.current = requestAnimationFrame(() => {
        pendingFrame.current = null;
        setState(current.current);
      });
    }
  }, []);

  const abort = useCallback(
    (id: string, kind: RequestKind) => {
      controllers.get(id)?.get(kind)?.abort();
    },
    [controllers],
  );

  /** Aborts every request of the Search and forgets it. */
  const forget = useCallback(
    (id: string) => {
      for (const controller of controllers.get(id)?.values() ?? []) {
        controller.abort();
      }
      controllers.delete(id);
      fold(forgetSearch({ searchId: id }));
    },
    [controllers, fold],
  );

  /** Aborts the Search's older request of `kind`, then runs `begin` in its place. */
  const start = useCallback(
    (
      id: string,
      kind: RequestKind,
      begin: (
        requestId: string,
        signal: AbortSignal,
      ) => AsyncGenerator<SearchEvent, unknown>,
    ) => {
      abort(id, kind);
      const controller = new AbortController();
      const kinds =
        controllers.get(id) ?? new Map<RequestKind, AbortController>();
      kinds.set(kind, controller);
      controllers.set(id, kinds);
      void drain(begin(ports.ids.next(), controller.signal), fold).finally(
        () => {
          if (kinds.get(kind) === controller) {
            kinds.delete(kind);
          }
        },
      );
    },
    [abort, controllers, fold, ports],
  );

  const run = useCallback(
    (id: string, query: string, collections: readonly CollectionSearch[]) => {
      abort(id, "more");
      start(id, "search", (requestId, signal) =>
        runSearch(
          { searchId: id, requestId, query, collections },
          { search: ports.search, signal },
        ),
      );
    },
    [abort, start, ports],
  );

  const retry = useCallback(
    (id: string) => {
      const { query, collections } = searchIn(current.current, id);
      run(id, query, collections);
    },
    [run],
  );

  const loadMore = useCallback(
    (id: string) => {
      const { query, collections, results } = searchIn(current.current, id);
      if (results.state !== "loaded" || results.next === null) {
        return;
      }
      const cursor = results.next;
      start(id, "more", (requestId, signal) =>
        loadMorePassages(
          { searchId: id, requestId, query, collections, cursor },
          { search: ports.search, signal },
        ),
      );
    },
    [start, ports],
  );

  const open = useCallback(
    (id: string, ref: PassageRef) => {
      start(id, "passage", (requestId, signal) =>
        openPassage(
          { searchId: id, requestId, ref },
          { search: ports.search, signal },
        ),
      );
    },
    [start, ports],
  );

  const retryPassage = useCallback(
    (id: string) => {
      const { passage } = searchIn(current.current, id);
      if (passage.state === "failed" || passage.state === "missing") {
        open(id, passage.ref);
      }
    },
    [open],
  );

  const close = useCallback(
    (id: string) => {
      fold(closePassage({ searchId: id }));
      abort(id, "passage");
    },
    [fold, abort],
  );

  const workspaceNow = useRef<WorkspaceState>(initialWorkspace);
  const [workspace, setWorkspace] = useState<WorkspaceState>(initialWorkspace);
  const changeWorkspace = useCallback((next: WorkspaceState) => {
    workspaceNow.current = next;
    setWorkspace(next);
  }, []);

  const launch = useCallback(
    (key: string, query: string, collections: readonly CollectionSearch[]) => {
      const previous = workspaceNow.current.launch;
      if (previous === key) {
        return;
      }
      if (previous !== null) {
        forget(launchSearchId(previous));
      }
      run(launchSearchId(key), query, collections);
      changeWorkspace({ launch: key, closed: false });
    },
    [forget, run, changeWorkspace],
  );

  const closeWorkspace = useCallback(() => {
    changeWorkspace({ ...workspaceNow.current, closed: true });
  }, [changeWorkspace]);

  // StrictMode runs this cleanup once on mount, before any request, so it
  // aborts nothing then. Clearing the marker lets the next fold schedule a
  // new frame, which pushes the whole of `current`, so nothing is lost.
  useEffect(
    () => () => {
      for (const kinds of controllers.values()) {
        for (const controller of kinds.values()) {
          controller.abort();
        }
      }
      if (pendingFrame.current !== null) {
        cancelAnimationFrame(pendingFrame.current);
        pendingFrame.current = null;
      }
    },
    [controllers],
  );

  return useMemo(
    () => ({
      search: (id: string) => searchIn(state, id),
      run,
      loadMore,
      retry,
      open,
      retryPassage,
      close,
      workspace: () => workspace,
      launch,
      closeWorkspace,
    }),
    [
      state,
      run,
      loadMore,
      retry,
      open,
      retryPassage,
      close,
      workspace,
      launch,
      closeWorkspace,
    ],
  );
}
