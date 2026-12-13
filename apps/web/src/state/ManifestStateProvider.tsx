import {
  initialManifestState,
  loadManifest,
  type ManifestApi,
  type ManifestState,
  manifestFailedMessage,
  manifestReducer,
} from "@nanite/use-cases";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { drain } from "./drain";
import {
  type ManifestStore,
  ManifestStoreContext,
} from "./manifestStoreContext";
import { useSessionStore } from "./sessionStoreContext";

interface ManifestStateProviderProps {
  /** Fixed for the provider's lifetime: the first one is kept. */
  readonly manifest: ManifestApi;
  readonly children: ReactNode;
}

/** Every Manifest query's key starts with this. */
const manifestKey = "manifest";

/**
 * Thrown inside the query function when the use-case ends with a failed
 * Manifest, so TanStack holds it as the query's error. It carries the
 * reducer's failed state, with the use-case's message. It never leaves this
 * file.
 */
class ManifestLoadFailed extends Error {
  readonly state: ManifestState;

  constructor(state: ManifestState) {
    super("The Manifest could not be loaded.");
    this.name = "ManifestLoadFailed";
    this.state = state;
  }
}

const loadingState = manifestReducer(initialManifestState, {
  type: "manifestLoading",
});

/** What the User sees for a query error that is not a failed load: a bug. */
const unexpectedFailureState = manifestReducer(initialManifestState, {
  type: "manifestFailed",
  message: manifestFailedMessage,
});

/** Runs the use-case and folds its events; resolves only a loaded state. */
async function loadedState(ports: {
  readonly manifest: ManifestApi;
}): Promise<ManifestState> {
  let state = initialManifestState;
  await drain(loadManifest({}, ports), (event) => {
    state = manifestReducer(state, event);
  });
  if (state.status === "loaded") {
    return state;
  }
  if (state.status === "failed") {
    throw new ManifestLoadFailed(state);
  }
  // `loadManifest` always ends loaded or failed; anything else is a bug in
  // it, so show the failure rather than an endless "Loading…".
  throw new Error(`The Manifest load ended ${state.status}.`);
}

/** The state the shells see, decided in this order. */
function stateFor(
  userId: string | undefined,
  error: Error | null,
  data: ManifestState | undefined,
): ManifestState {
  if (userId === undefined) {
    return initialManifestState;
  }
  if (error instanceof ManifestLoadFailed) {
    return error.state;
  }
  if (error !== null) {
    return unexpectedFailureState;
  }
  return data ?? loadingState;
}

/**
 * Holds the signed-in User's Manifest for the whole app, and loads it on
 * `manifest` once each time a User becomes signed in, whatever page they are
 * on. It stays mounted while the Session changes (a remount would reset the
 * sign-in callback screen and drop the Conversations). TanStack Query (the
 * client from `QueryStateProvider`) does the caching:
 *
 * - One query per User ID, enabled only while a User is signed in. A load
 *   still running for an earlier ID lands under that ID, which is no longer
 *   read. TanStack shares one load per ID, so StrictMode's second mount does
 *   not load again; the query function must not read `signal`, or that
 *   remount would cancel and repeat it.
 * - When no User is signed in, every Manifest query is removed (cancelling
 *   any load still running), so the same User signing in again (the
 *   callback clears the ID while it completes) loads afresh.
 * - The query function runs `loadManifest` and folds its events through the
 *   reducer. A failed load is thrown as `ManifestLoadFailed`, and its state
 *   is shown. Try again is `refetch()`: TanStack clears the error of a query
 *   with no data when it refetches, so the loading screen shows meanwhile.
 */
export function ManifestStateProvider({
  manifest,
  children,
}: ManifestStateProviderProps) {
  const [ports] = useState(() => ({ manifest }));
  const userId = useSessionStore().state.user?.id;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [manifestKey, userId],
    queryFn: () => loadedState(ports),
    enabled: userId !== undefined,
  });

  useEffect(() => {
    if (userId === undefined) {
      queryClient.removeQueries({ queryKey: [manifestKey] });
    }
  }, [userId, queryClient]);

  const { error, data, refetch } = query;
  const state = stateFor(userId, error, data);
  const store = useMemo<ManifestStore>(
    () => ({
      state,
      retry: () => {
        if (userId !== undefined) {
          void refetch();
        }
      },
    }),
    [state, userId, refetch],
  );
  return <ManifestStoreContext value={store}>{children}</ManifestStoreContext>;
}
