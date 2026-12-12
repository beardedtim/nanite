import { err, ok, type Result } from "@nanite/lib";
import type { Identity, IdentityError } from "@nanite/use-cases";
import { ErrorResponse } from "oidc-client-ts";
import { toSignedInUser } from "./toSignedInUser";

/** Where `returnTo` goes when the callback's User carries none. */
const home = "/";

/**
 * The messages of the plain `Error`s `oidc-client-ts` (3.x) throws when the
 * callback URL holds no callback, or one this browser never started. The
 * library has no class for them, so they are told apart by message.
 */
const callbackStateFailures: ReadonlySet<string> = new Set([
  "No state in response",
  "No matching state found in storage",
  "State does not match",
  "Expected code in response",
]);

function detailOf(error: unknown): string {
  return error instanceof Error
    ? `${error.name}: ${error.message}`
    : String(error);
}

function unavailable(error: unknown): IdentityError {
  return { kind: "unavailable", detail: detailOf(error) };
}

/**
 * A failed callback is `rejected` when the provider turned it down (an
 * `ErrorResponse`) or its state is missing or unknown; anything else, such as
 * the network, is `unavailable`.
 */
function callbackFailure(error: unknown): IdentityError {
  const rejected =
    error instanceof ErrorResponse ||
    (error instanceof Error && callbackStateFailures.has(error.message));
  return rejected
    ? { kind: "rejected", detail: detailOf(error) }
    : unavailable(error);
}

/**
 * Runs one call to the OIDC client, turning whatever it throws or rejects
 * with, synchronously or not, into an `err`.
 */
async function attempt<Value>(
  call: () => Promise<Value>,
  failure: (error: unknown) => IdentityError = unavailable,
): Promise<Result<Value, IdentityError>> {
  try {
    return ok(await call());
  } catch (error) {
    return err(failure(error));
  }
}

/** A User as the OIDC client gives it: only what this adapter reads. */
export interface OidcUser {
  /** The ID token's claims. */
  readonly profile: unknown;
  /** What the sign-in request carried in `state`; set only on the callback's User. */
  readonly state?: unknown;
  /** Whether the access token has expired; undefined when it never expires. */
  readonly expired: boolean | undefined;
  /** The access token the API takes as a Bearer token. */
  // biome-ignore lint/style/useNamingConvention: oidc-client-ts's field.
  readonly access_token: string;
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
 * - Every failure of the OIDC client is an `err`: `unavailable`, except a
 *   callback the provider turned down or this browser never started
 *   (`rejected`) and a profile with no usable subject (`unreadable`).
 * - `endSession` removes the stored User even when the provider cannot be
 *   reached, and only then answers `err`.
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
    const callback = await attempt(
      () => manager.signinRedirectCallback(url),
      callbackFailure,
    );
    if (!callback.ok) {
      return callback;
    }
    const user = toSignedInUser(callback.value.profile);
    if (!user.ok) {
      return user;
    }
    const { state } = callback.value;
    return ok({
      user: user.value,
      returnTo: typeof state === "string" ? state : home,
    });
  }

  return {
    storedUser: async () => {
      const user = await attempt(() => manager.getUser());
      if (!user.ok) {
        return user;
      }
      if (user.value === null || user.value.expired === true) {
        return ok(undefined);
      }
      return toSignedInUser(user.value.profile);
    },
    redirectToSignIn: (returnTo) =>
      attempt(() => manager.signinRedirect({ state: returnTo })),
    handleSignInCallback: () => {
      const url = currentUrl();
      if (handled?.url !== url) {
        handled = { url, result: finishSignIn(url) };
      }
      return handled.result;
    },
    endSession: async () => {
      const signedOut = await attempt(() => manager.signoutRedirect());
      // The library removes the User before it fetches the provider's
      // metadata; this also covers a failure before that point.
      const removed = await attempt(() => manager.removeUser());
      // A failed removal matters most: the session is still stored.
      return removed.ok ? signedOut : removed;
    },
  };
}
