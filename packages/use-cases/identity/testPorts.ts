import { err, ok, type Result } from "@nanite/lib";
import type { Identity, IdentityError } from "./ports";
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
 * session; `callback` is what `handleSignInCallback` answers (`rejected`
 * without one). Each method in `failing` returns an `unavailable` error;
 * `endSession` clears the stored session first, as the port requires.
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

  /** An `unavailable` error when `method` is told to fail. */
  function failure(method: IdentityMethod): Result<void, IdentityError> {
    return options.failing?.includes(method) === true
      ? err({ kind: "unavailable", detail: "provider unavailable" })
      : ok();
  }

  const identity: Identity = {
    storedUser: () => {
      const failed = failure("storedUser");
      return Promise.resolve(failed.ok ? ok(state.stored) : failed);
    },
    redirectToSignIn: (returnTo) => {
      redirects.push(returnTo);
      return Promise.resolve(failure("redirectToSignIn"));
    },
    handleSignInCallback: () => {
      const failed = failure("handleSignInCallback");
      if (!failed.ok) {
        return Promise.resolve(failed);
      }
      if (options.callback === undefined) {
        return Promise.resolve(
          err({ kind: "rejected", detail: "no sign-in callback in this URL" }),
        );
      }
      state.stored = options.callback.user;
      return Promise.resolve(ok(options.callback));
    },
    endSession: () => {
      endSessionCalls += 1;
      state.stored = undefined;
      return Promise.resolve(failure("endSession"));
    },
  };

  return {
    identity,
    redirects,
    endSessionCalls: () => endSessionCalls,
    storedUser: () => state.stored,
  };
}

/**
 * A provider whose every method throws before it returns a promise: a bug,
 * which the use-cases' safety net must still report.
 */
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
