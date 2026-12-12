import type { IdentityEvent } from "./events";
import type { IdentityPorts } from "./ports";
import { reportingSessionFailures } from "./reportingSessionFailures";
import { homePath, safeReturnTo } from "./safeReturnTo";

async function* completing(
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, string> {
  yield { type: "signInCompleting" };
  // A callback that fails is reported by `reportingSessionFailures`, which
  // then returns `homePath`.
  const callback = await ports.identity.handleSignInCallback();
  const returnTo = safeReturnTo(callback.returnTo);
  yield { type: "signedIn", user: callback.user, returnTo };
  return returnTo;
}

/**
 * Finishes signing in from the callback in the current URL. Returns the path
 * to go to next: the checked return path, or `/` when signing in failed.
 * Never throws: a failure is reported as `sessionFailed`.
 */
export async function* completeSignIn(
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, string> {
  return yield* reportingSessionFailures(completing(ports), homePath);
}
