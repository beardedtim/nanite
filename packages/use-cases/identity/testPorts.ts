import type { Identity } from "./ports";
import type { SignedInUser } from "./user";

type IdentityMethod = keyof Identity;

/**
 * In-memory ports for the identity use-case tests. Not exported from the
 * package: apps use `createInMemoryIdentity` from the adapters.
 */

export function aSignedInUser(
  overrides: Partial<SignedInUser> = {},
): SignedInUser {
  return { id: "user-1", name: "alice", ...overrides };
}

/**
 * Records what reached the provider. `stored` is the User in the stored
 * session; `callback` is what `handleSignInCallback` answers (it rejects
 * without one). Each method in `failing` rejects; `endSession` clears the
 * stored session first, as the port requires.
 */
export function fakeIdentity(
  options: {
    readonly stored?: SignedInUser;
    readonly callback?: {
      readonly user: SignedInUser;
      readonly returnTo: string;
    };
    readonly failing?: readonly IdentityMethod[];
  } = {},
) {
  const state: { stored: SignedInUser | undefined } = {
    stored: options.stored,
  };
  const redirects: string[] = [];
  let endSessionCalls = 0;

  function guard(method: IdentityMethod): Promise<void> {
    return options.failing?.includes(method) === true
      ? Promise.reject(new Error("provider unavailable"))
      : Promise.resolve();
  }

  const identity: Identity = {
    storedUser: async () => {
      await guard("storedUser");
      return state.stored;
    },
    redirectToSignIn: async (returnTo) => {
      redirects.push(returnTo);
      await guard("redirectToSignIn");
    },
    handleSignInCallback: async () => {
      await guard("handleSignInCallback");
      if (options.callback === undefined) {
        throw new Error("no sign-in callback in this URL");
      }
      state.stored = options.callback.user;
      return options.callback;
    },
    endSession: async () => {
      endSessionCalls += 1;
      state.stored = undefined;
      await guard("endSession");
    },
  };

  return {
    identity,
    redirects,
    endSessionCalls: () => endSessionCalls,
    storedUser: () => state.stored,
  };
}

/** A provider whose every method throws before it returns a promise. */
export const throwingIdentity: Identity = {
  storedUser: () => {
    throw new Error("broken");
  },
  redirectToSignIn: () => {
    throw new Error("broken");
  },
  handleSignInCallback: () => {
    throw new Error("broken");
  },
  endSession: () => {
    throw new Error("broken");
  },
};
