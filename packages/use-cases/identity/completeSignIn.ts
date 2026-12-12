import type { IdentityEvent } from "./events";
import type { IdentityPorts } from "./ports";
import {
  reportingSessionFailures,
  unexpectedSessionFailure,
} from "./reportingSessionFailures";
import { homePath, safeReturnTo } from "./safeReturnTo";

async function* completing(
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, string> {
  yield { type: "signInCompleting" };
  const callback = await ports.identity.handleSignInCallback();
  if (!callback.ok) {
    yield { type: "sessionFailed", message: unexpectedSessionFailure };
    return homePath;
  }
  const returnTo = safeReturnTo(callback.value.returnTo);
  yield { type: "signedIn", user: callback.value.user, returnTo };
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
