import type { Identity } from "@nanite/use-cases";
import { toSignedInUser } from "./toSignedInUser";

/** Where `returnTo` goes when the callback's User carries none. */
const home = "/";

/** A User as the OIDC client gives it: only what this adapter reads. */
export interface OidcUser {
  /** The ID token's claims. */
  readonly profile: unknown;
  /** What the sign-in request carried in `state`; set only on the callback's User. */
  readonly state?: unknown;
  /** Whether the access token has expired; undefined when it never expires. */
  readonly expired: boolean | undefined;
}

/**
 * The slice of `oidc-client-ts`'s `UserManager` this adapter uses. The real
 * `UserManager` fits it (see `createOidcManager`); tests pass a hand-written
 * one.
 */
export interface OidcManager {
  /** The stored User, or null. */
  readonly getUser: () => Promise<OidcUser | null>;
  /** Navigates to the sign-in page, sending `state` along. */
  readonly signinRedirect: (args: { readonly state: string }) => Promise<void>;
  /** Finishes signing in from the callback `url`, and stores the User. */
  readonly signinRedirectCallback: (url: string) => Promise<OidcUser>;
  /** Removes the stored User, then navigates to the provider's sign-out page. */
  readonly signoutRedirect: () => Promise<void>;
  /** Removes the stored User. */
  readonly removeUser: () => Promise<void>;
}

export interface OidcIdentityOptions {
  /** The current URL, read when a sign-in callback is handled. Defaults to `location.href`. */
  readonly currentUrl?: () => string;
}

/**
 * The `Identity` port on an OIDC client.
 *
 * - `returnTo` travels in the sign-in request's `state`.
 * - A stored User whose access token has expired counts as none: nothing
 *   renews an already expired token when the page loads.
 * - `handleSignInCallback` handles each URL once and answers every later call
 *   for that URL with the same result, so StrictMode's second run does not
 *   reuse the provider's one-time code.
 * - `endSession` removes the stored User even when the provider cannot be
 *   reached, and only then rejects.
 */
export function createOidcIdentity(
  manager: OidcManager,
  { currentUrl = () => globalThis.location.href }: OidcIdentityOptions = {},
): Identity {
  let handled:
    | {
        readonly url: string;
        readonly result: ReturnType<Identity["handleSignInCallback"]>;
      }
    | undefined;

  async function finishSignIn(
    url: string,
  ): ReturnType<Identity["handleSignInCallback"]> {
    const user = await manager.signinRedirectCallback(url);
    return {
      user: toSignedInUser(user.profile),
      returnTo: typeof user.state === "string" ? user.state : home,
    };
  }

  return {
    storedUser: async () => {
      const user = await manager.getUser();
      if (user === null || user.expired === true) {
        return;
      }
      return toSignedInUser(user.profile);
    },
    redirectToSignIn: (returnTo) => manager.signinRedirect({ state: returnTo }),
    handleSignInCallback: () => {
      const url = currentUrl();
      if (handled?.url !== url) {
        handled = { url, result: finishSignIn(url) };
      }
      return handled.result;
    },
    endSession: async () => {
      try {
        await manager.signoutRedirect();
      } finally {
        // The library removes the User before it fetches the provider's
        // metadata; this also covers a failure before that point.
        await manager.removeUser();
      }
    },
  };
}
