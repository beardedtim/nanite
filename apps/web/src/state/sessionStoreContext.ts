import type { SessionState } from "@nanite/use-cases";
import { createContext, use } from "react";

/** The User's sign-in Session: what the reducer holds, and how to change it. */
export interface SessionStore {
  readonly state: SessionState;
  /**
   * Leaves the app for the sign-in page, to come back to `returnTo`. The page
   * navigates away, so there is nothing to wait for.
   */
  readonly signIn: (returnTo: string) => void;
  /** Ends the Session. The page may navigate away to the provider. */
  readonly signOut: () => void;
  /**
   * Finishes signing in from the callback in the URL. Resolves the checked
   * path to go to next, or `/` when it failed: tell failure from `state`.
   */
  readonly completeSignIn: () => Promise<string>;
}

/**
 * App-private: how the shell and screens below `SessionStateProvider` reach
 * the Session. Features never see it; the shell turns it into their contracts.
 */
export const SessionStoreContext = createContext<SessionStore | null>(null);

export function useSessionStore(): SessionStore {
  const value = use(SessionStoreContext);
  if (value === null) {
    throw new Error(
      "useSessionStore must be used inside a <SessionStateProvider>",
    );
  }
  return value;
}
