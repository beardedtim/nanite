import type { IdentityEvent } from "./events";
import type { IdentityPorts } from "./ports";
import { reportingSessionFailures } from "./reportingSessionFailures";
import { safeReturnTo } from "./safeReturnTo";

async function* signingIn(
  input: SignInInput,
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, undefined> {
  // Reported before the redirect: the page may leave before it settles.
  yield { type: "signInStarted" };
  // A redirect that fails is reported by `reportingSessionFailures`.
  await ports.identity.redirectToSignIn(safeReturnTo(input.returnTo));
  // It settled, so the page came back without signing in.
  yield { type: "signInAbandoned" };
  return undefined;
}

export interface SignInInput {
  /** The path to come back to after signing in; checked by `safeReturnTo`. */
  readonly returnTo: string;
}

/**
 * Leaves the app for the sign-in page. It yields `signInStarted` before it
 * starts the redirect, and the page then navigates away, so callers must not
 * wait for it to finish. It finishes only if the page comes back (the User
 * pressed Back on the sign-in page), yielding `signInAbandoned`. Never
 * throws: a redirect that fails is reported as `sessionFailed`.
 */
export async function* signIn(
  input: SignInInput,
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, undefined> {
  return yield* reportingSessionFailures(signingIn(input, ports), undefined);
}
