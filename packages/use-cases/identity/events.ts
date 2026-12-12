import type { SignedInUser } from "./user";

/**
 * Everything the identity use-cases report. Every failure is reported as
 * `sessionFailed` with a fixed message, never the provider's error text; the
 * use-cases never throw.
 *
 * - `sessionRestored` / `noSessionFound`: what `restoreSession` found stored.
 * - `signInStarted`: the app is about to leave for the sign-in page.
 * - `signInAbandoned`: the page came back before the User signed in (for
 *   example, they pressed Back on the sign-in page and the browser restored
 *   the app from its back/forward cache).
 * - `signInCompleting` / `signedIn`: the sign-in callback is being read, then
 *   it succeeded. `returnTo` has already passed `safeReturnTo`.
 * - `signedOut`: the User is signed out of the app. It comes before the
 *   provider is asked to end its session, which always clears the stored one.
 * - `signOutIncomplete`: follows `signedOut` when the provider could not end
 *   its own session. The User is still signed out of the app.
 */
export type IdentityEvent =
  | { readonly type: "sessionRestored"; readonly user: SignedInUser }
  | { readonly type: "noSessionFound" }
  | { readonly type: "signInStarted" }
  | { readonly type: "signInAbandoned" }
  | { readonly type: "signInCompleting" }
  | {
      readonly type: "signedIn";
      readonly user: SignedInUser;
      readonly returnTo: string;
    }
  | { readonly type: "signedOut" }
  | { readonly type: "signOutIncomplete" }
  | { readonly type: "sessionFailed"; readonly message: string };
