import type { SignedInUser } from "./user";

/**
 * The sign-in provider, as the identity use-cases need it. It names no auth
 * technology; the adapters do. "Session" here always means the User's sign-in
 * session, never a Conversation.
 */
export interface Identity {
  /** The User in the stored session; undefined when there is none. */
  readonly storedUser: () => Promise<SignedInUser | undefined>;
  /**
   * Leaves the app for the sign-in page; `returnTo` comes back from the
   * callback. The page navigates away, so the promise usually never settles.
   * It resolves only if the page comes back without signing in (Back from
   * the sign-in page, restored from the back/forward cache), and rejects only
   * if the redirect could not start.
   */
  readonly redirectToSignIn: (returnTo: string) => Promise<void>;
  /**
   * Reads the sign-in callback in the current URL and stores the session, so
   * `storedUser` returns the User afterwards.
   */
  readonly handleSignInCallback: () => Promise<{
    readonly user: SignedInUser;
    readonly returnTo: string;
  }>;
  /**
   * Ends the session. It ALWAYS clears the stored session, even when the
   * provider cannot be reached, and only then rejects.
   */
  readonly endSession: () => Promise<void>;
}

/** The ports every identity use-case takes. */
export interface IdentityPorts {
  readonly identity: Identity;
}
