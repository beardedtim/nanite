import type { OidcManager, OidcUser } from "./oidcIdentity";

/**
 * A hand-written OIDC client for the `createOidcIdentity` tests. Not exported
 * from the package.
 */

// The OIDC claim, by name (a computed key keeps its spelling).
export const username = "preferred_username";
export const aliceProfile = { sub: "user-1", [username]: "alice" };
export const alice = { id: "user-1", name: "alice" };
export const callbackUrl =
  "http://localhost:5173/auth/callback?code=one&state=one";
export const aliceAccessToken = "alice-access-token";

export function oidcUser(overrides: Partial<OidcUser> = {}): OidcUser {
  return {
    profile: aliceProfile,
    expired: false,
    // biome-ignore lint/style/useNamingConvention: oidc-client-ts's field.
    access_token: aliceAccessToken,
    ...overrides,
  };
}

export interface FakeManagerOptions {
  /** The User stored at the start. */
  readonly stored?: OidcUser;
  /** The User the callback answers; its `state` is the last redirect's. */
  readonly callbackUser?: OidcUser;
  /** What the callback rejects with instead. */
  readonly callbackError?: unknown;
  /** What `getUser` rejects with instead. */
  readonly getUserError?: unknown;
  /** What `signinRedirect` rejects with instead. */
  readonly signinError?: unknown;
  /**
   * `signoutRedirect` rejects before it removes the User (as it would if it
   * failed before reaching its own removal).
   */
  readonly signoutFails?: boolean;
  /** `removeUser` rejects without removing the User. */
  readonly removeUserFails?: boolean;
}

/**
 * A hand-written `OidcManager` that behaves like `UserManager` at this seam:
 * the callback stores its User and carries back the redirect's `state`, and
 * a sign-out that succeeds removes the User before it navigates. It records
 * what reached it.
 */
export function fakeManager(options: FakeManagerOptions = {}) {
  let stored = options.stored ?? null;
  let lastState: string | undefined;
  const calls: string[] = [];
  const redirectStates: string[] = [];
  const callbackUrls: string[] = [];

  const manager: OidcManager = {
    getUser: () => {
      calls.push("getUser");
      if (options.getUserError !== undefined) {
        return Promise.reject(options.getUserError);
      }
      return Promise.resolve(stored);
    },
    signinRedirect: ({ state }) => {
      calls.push("signinRedirect");
      redirectStates.push(state);
      if (options.signinError !== undefined) {
        return Promise.reject(options.signinError);
      }
      lastState = state;
      return Promise.resolve();
    },
    signinRedirectCallback: (url) => {
      calls.push("signinRedirectCallback");
      callbackUrls.push(url);
      if (options.callbackError !== undefined) {
        return Promise.reject(options.callbackError);
      }
      const user = {
        ...(options.callbackUser ?? oidcUser()),
        ...(lastState === undefined ? {} : { state: lastState }),
      };
      stored = user;
      return Promise.resolve(user);
    },
    signoutRedirect: () => {
      calls.push("signoutRedirect");
      if (options.signoutFails === true) {
        return Promise.reject(new TypeError("Failed to fetch"));
      }
      stored = null;
      return Promise.resolve();
    },
    removeUser: () => {
      calls.push("removeUser");
      if (options.removeUserFails === true) {
        return Promise.reject(new DOMException("blocked", "SecurityError"));
      }
      stored = null;
      return Promise.resolve();
    },
  };
  return {
    manager,
    calls,
    redirectStates,
    callbackUrls,
    stored: () => stored,
  };
}
