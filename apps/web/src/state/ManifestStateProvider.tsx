import {
  initialManifestState,
  loadManifest,
  type ManifestApi,
  type ManifestEvent,
  type ManifestState,
  manifestReducer,
} from "@nanite/use-cases";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { drain } from "./drain";
import {
  type ManifestStore,
  ManifestStoreContext,
} from "./manifestStoreContext";
import { createSerialQueue } from "./serialQueue";
import { useSessionStore } from "./sessionStoreContext";

interface ManifestStateProviderProps {
  /** Fixed for the provider's lifetime: the first one is kept. */
  readonly manifest: ManifestApi;
  readonly children: ReactNode;
}

/** The reducer's state, and the User it belongs to. */
interface HeldManifest {
  readonly userId: string | undefined;
  readonly state: ManifestState;
}

type HeldAction =
  | {
      readonly type: "event";
      readonly userId: string;
      readonly event: ManifestEvent;
    }
  | { readonly type: "forget" };

const nothingHeld: HeldManifest = {
  userId: undefined,
  state: initialManifestState,
};

/** Folds a User's event into their state; another User's starts from idle. */
function heldReducer(held: HeldManifest, action: HeldAction): HeldManifest {
  if (action.type === "forget") {
    return nothingHeld;
  }
  const from =
    held.userId === action.userId ? held.state : initialManifestState;
  return {
    userId: action.userId,
    state: manifestReducer(from, action.event),
  };
}

/**
 * Holds the signed-in User's Manifest for the whole app, and loads it on
 * `manifest` once each time a User becomes signed in, whatever page they are
 * on. It stays mounted while the Session changes (a remount would reset the
 * sign-in callback screen and drop the Conversations), and resets itself
 * instead:
 *
 * - The state belongs to one User ID. For any other ID, or none, it reads as
 *   `idle`, and a load still running for an earlier ID is ignored.
 * - The load guard is a ref holding the ID last seen, not an effect cleanup,
 *   so StrictMode's second effect run does not load again. It clears when
 *   the ID does, so the same User signing in again (the callback clears the
 *   ID while it completes) loads again.
 * - Loads go through one queue, so they never overlap.
 */
export function ManifestStateProvider({
  manifest,
  children,
}: ManifestStateProviderProps) {
  const [ports] = useState(() => ({ manifest }));
  const [held, dispatch] = useReducer(heldReducer, nothingHeld);
  const [enqueue] = useState(createSerialQueue);
  const userId = useSessionStore().state.user?.id;

  // Each load takes a ticket; only the newest one's events are folded.
  const latestTicket = useRef<number>(0);
  const load = useCallback(
    (forUserId: string) => {
      latestTicket.current += 1;
      const ticket = latestTicket.current;
      void enqueue(() =>
        drain(loadManifest({}, ports), (event) => {
          if (ticket === latestTicket.current) {
            dispatch({ type: "event", userId: forUserId, event });
          }
        }),
      );
    },
    [enqueue, ports],
  );

  const lastSeenUserId = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (userId === lastSeenUserId.current) {
      return;
    }
    lastSeenUserId.current = userId;
    if (userId === undefined) {
      latestTicket.current += 1;
      dispatch({ type: "forget" });
      return;
    }
    load(userId);
  }, [userId, load]);

  const state =
    userId !== undefined && held.userId === userId
      ? held.state
      : initialManifestState;
  const store = useMemo<ManifestStore>(
    () => ({
      state,
      retry: () => {
        if (userId !== undefined) {
          load(userId);
        }
      },
    }),
    [state, userId, load],
  );
  return <ManifestStoreContext value={store}>{children}</ManifestStoreContext>;
}
