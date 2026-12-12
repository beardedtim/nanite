import type { IdentityEvent } from "./events";
import type { IdentityPorts } from "./ports";
import { reportingSessionFailures } from "./reportingSessionFailures";

async function* signingOut(
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, boolean> {
  // Reported first: the provider's sign-out page may replace the app before
  // `endSession` settles, and a bug in it must not leave the User shown as
  // signed in. `endSession` always clears the stored session.
  yield { type: "signedOut" };
  const ended = await ports.identity.endSession();
  if (!ended.ok) {
    yield { type: "signOutIncomplete" };
  }
  return ended.ok;
}

/**
 * Ends the session. Returns whether the provider ended its own session too.
 * The stored session is always cleared, so it yields `signedOut` first,
 * before it asks the provider; when the provider could not be reached,
 * `signOutIncomplete` follows. Never throws: anything unexpected is reported
 * as `sessionFailed`, after `signedOut`.
 */
export async function* signOut(
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, boolean> {
  return yield* reportingSessionFailures(signingOut(ports), false);
}
