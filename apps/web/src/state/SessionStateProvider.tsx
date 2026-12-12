import {
  completeSignIn,
  type Identity,
  type IdentityEvent,
  initialSessionState,
  restoreSession,
  sessionReducer,
  signIn,
  signOut,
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
import { createSerialQueue } from "./serialQueue";
import { type SessionStore, SessionStoreContext } from "./sessionStoreContext";

interface SessionStateProviderProps {
  /** Fixed for the provider's lifetime: the first one is kept. */
  readonly identity: Identity;
  readonly children: ReactNode;
}

/**
 * Holds the User's sign-in Session for the whole app, and runs the identity
 * use-cases on `identity`. It does not read the URL: the shell passes the
 * path to come back to, and the callback screen asks it to finish signing in.
 *
 * - Every use-case goes through one queue, so the restore on mount and the
 *   sign-in callback never interleave. Either order ends right, because the
 *   reducer ignores `noSessionFound` once signing in has moved on.
 * - Signing in and out leave the page, so their tasks may never settle.
 *   Nothing waits on them; a task queued behind one runs only if the page
 *   comes back (Back from the sign-in page settles it).
 */
export function SessionStateProvider({
  identity,
  children,
}: SessionStateProviderProps) {
  const [ports] = useState(() => ({ identity }));
  const [state, dispatch] = useReducer(sessionReducer, initialSessionState);
  const [enqueue] = useState(createSerialQueue);

  const run = useCallback(
    <Returned,>(
      start: () => AsyncGenerator<IdentityEvent, Returned>,
    ): Promise<Returned> => enqueue(() => drain(start(), dispatch)),
    [enqueue],
  );

  // StrictMode runs effects twice on mount, on the same instance, so the ref
  // survives and the second run finds the restore already queued. On a page
  // load at the callback, the screen's effect runs first and queues the
  // callback ahead of this restore.
  const restoreStarted = useRef<boolean>(false);
  useEffect(() => {
    if (restoreStarted.current) {
      return;
    }
    restoreStarted.current = true;
    void run(() => restoreSession(ports));
  }, [ports, run]);

  const actions = useMemo(
    () => ({
      signIn: (returnTo: string) => {
        void run(() => signIn({ returnTo }, ports));
      },
      signOut: () => {
        void run(() => signOut(ports));
      },
      completeSignIn: () => run(() => completeSignIn(ports)),
    }),
    [ports, run],
  );

  const store = useMemo<SessionStore>(
    () => ({ state, ...actions }),
    [state, actions],
  );
  return <SessionStoreContext value={store}>{children}</SessionStoreContext>;
}
