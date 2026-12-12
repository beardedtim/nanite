import { err, ok, type Result } from "@nanite/lib";
import type { Identity, IdentityError, SignedInUser } from "@nanite/use-cases";

function copied<Value>(value: Value): Value {
  return structuredClone(value);
}

/** A method of the `Identity` port, by name. */
export type IdentityMethod = keyof Identity;

export interface InMemoryIdentityOptions {
  /** The User in the stored session at the start; none when left out. */
  readonly user?: SignedInUser;
  /**
   * What the sign-in callback in the URL holds. Without it,
   * `handleSignInCallback` answers `rejected`, as it does on a URL with no
   * callback.
   */
  readonly callback?: {
    readonly user: SignedInUser;
    readonly returnTo: string;
  };
  /**
   * Methods that answer `unavailable`. `endSession` still clears the stored
   * session first, as the port requires.
   */
  readonly failing?: readonly IdentityMethod[];
  /**
   * Methods whose calls wait, before doing anything, until the test calls
   * `release` for them. Lets a test choose which of two calls settles first.
   */
  readonly holding?: readonly IdentityMethod[];
}

export interface InMemoryIdentity extends Identity {
  /** The name of every method called so far, in call order. */
  readonly calls: readonly IdentityMethod[];
  /**
   * The `returnTo` of every `redirectToSignIn` call, in order, recorded when
   * the call arrives (also when it is held or fails).
   */
  readonly redirects: readonly string[];
  /** The User in the stored session now. */
  readonly currentUser: () => SignedInUser | undefined;
  /** Lets the held calls of `method`, waiting now or made later, go on. */
  readonly release: (method: IdentityMethod) => void;
  /**
   * Brings the page back to the app before the User signs in, as Back from
   * the sign-in page does: every `redirectToSignIn` that has left the page
   * resolves. Later redirects leave the page again and wait for the next
   * `comeBack`. A redirect still held by `holding` has not left yet, so it is
   * not brought back.
   */
  readonly comeBack: () => void;
}

/**
 * A sign-in provider kept in memory, for tests and `renderApp`. It behaves
 * like the real one through the port: a handled callback stores its User, so
 * `storedUser` returns it afterwards, and every call answers the same callback
 * (as the OIDC adapter does for StrictMode's second run). `redirectToSignIn`
 * leaves the page, so it stays pending until the test calls `comeBack` (or
 * answers `unavailable` at once when told to fail). Users are copied in and
 * out, so callers never share one.
 */
export function createInMemoryIdentity(
  options: InMemoryIdentityOptions = {},
): InMemoryIdentity {
  let stored = options.user === undefined ? undefined : copied(options.user);
  const callback =
    options.callback === undefined ? undefined : copied(options.callback);
  const failing = new Set(options.failing);
  const held = new Set(options.holding);
  const waiting = new Map<IdentityMethod, (() => void)[]>();
  const calls: IdentityMethod[] = [];
  const redirects: string[] = [];
  /** Resolves each redirect that has left the page. */
  let away: (() => void)[] = [];

  /** Records the call, then waits while `method` is held. */
  function arrive(method: IdentityMethod): Promise<void> {
    calls.push(method);
    if (!held.has(method)) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      waiting.set(method, [...(waiting.get(method) ?? []), resolve]);
    });
  }

  /** An `unavailable` error when `method` is told to fail. */
  function failure(method: IdentityMethod): Result<void, IdentityError> {
    return failing.has(method)
      ? err({
          kind: "unavailable",
          detail: `${method} failed (in-memory identity told to fail)`,
        })
      : ok();
  }

  return {
    calls,
    redirects,
    currentUser: () => (stored === undefined ? undefined : copied(stored)),
    comeBack: () => {
      const returning = away;
      away = [];
      for (const resolve of returning) {
        resolve();
      }
    },
    release: (method) => {
      held.delete(method);
      for (const resolve of waiting.get(method) ?? []) {
        resolve();
      }
      waiting.delete(method);
    },
    storedUser: async () => {
      await arrive("storedUser");
      const failed = failure("storedUser");
      if (!failed.ok) {
        return failed;
      }
      return ok(stored === undefined ? undefined : copied(stored));
    },
    redirectToSignIn: async (returnTo) => {
      redirects.push(returnTo);
      await arrive("redirectToSignIn");
      const failed = failure("redirectToSignIn");
      if (!failed.ok) {
        return failed;
      }
      // The page has left; it settles only if it comes back.
      await new Promise<void>((resolve) => {
        away.push(resolve);
      });
      return ok();
    },
    handleSignInCallback: async () => {
      await arrive("handleSignInCallback");
      const failed = failure("handleSignInCallback");
      if (!failed.ok) {
        return failed;
      }
      if (callback === undefined) {
        return err({
          kind: "rejected",
          detail: "No sign-in callback in this URL.",
        });
      }
      stored = copied(callback.user);
      return ok(copied(callback));
    },
    endSession: async () => {
      await arrive("endSession");
      stored = undefined;
      return failure("endSession");
    },
  };
}
