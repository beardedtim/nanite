import type { Result } from "@nanite/lib";
import type { SignedInUser } from "./user";

/**
 * How a call to the sign-in provider can fail. Plain data, told apart by
 * `kind`; `detail` is for logs, never for the User.
 *
 * - `unavailable`: the provider can't be reached, or the redirect can't start.
 * - `rejected`: there is no sign-in callback in the URL, or the provider
 *   refused its code or state.
 * - `unreadable`: the provider's profile has no usable subject.
 */
export type IdentityError =
  | { readonly kind: "unavailable"; readonly detail: string }
  | { readonly kind: "rejected"; readonly detail: string }
  | { readonly kind: "unreadable"; readonly detail: string };

/**
 * The sign-in provider, as the identity use-cases need it. It names no auth
 * technology; the adapters do. "Session" here always means the User's sign-in
 * session, never a Conversation.
 *
 * Every method reports an expected failure as an `err`; its promise rejects
 * only for a bug.
 */
export interface Identity {
  /** The User in the stored session; `ok(undefined)` when there is none. */
  readonly storedUser: () => Promise<
    Result<SignedInUser | undefined, IdentityError>
  >;
  /**
   * Leaves the app for the sign-in page; `returnTo` comes back from the
   * callback. The page navigates away, so the promise usually never settles.
   * It settles with `ok()` only if the page comes back without signing in
   * (Back from the sign-in page, restored from the back/forward cache), and
   * with `err` if the redirect could not start.
   */
  readonly redirectToSignIn: (
    returnTo: string,
  ) => Promise<Result<void, IdentityError>>;
  /**
   * Reads the sign-in callback in the current URL and stores the session, so
   * `storedUser` returns the User afterwards.
   */
  readonly handleSignInCallback: () => Promise<
    Result<
      { readonly user: SignedInUser; readonly returnTo: string },
      IdentityError
    >
  >;
  /**
   * Ends the session. It ALWAYS clears the stored session, even when the
   * provider cannot be reached, and only then returns `err`.
   */
  readonly endSession: () => Promise<Result<void, IdentityError>>;
}

/** The ports every identity use-case takes. */
export interface IdentityPorts {
  readonly identity: Identity;
}
