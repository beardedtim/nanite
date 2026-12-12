import type { IdentityEvent } from "./events";
import type { IdentityPorts } from "./ports";
import { reportingSessionFailures } from "./reportingSessionFailures";

async function* signingOut(
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, boolean> {
  let ended = true;
  try {
    await ports.identity.endSession();
  } catch {
    // `endSession` clears the stored session before it rejects.
    ended = false;
  }
  yield { type: "signedOut" };
  if (!ended) {
    yield { type: "signOutIncomplete" };
  }
  return ended;
}

/**
 * Ends the session. Returns whether the provider ended its own session too.
 * The stored session is always cleared, so it always yields `signedOut`;
 * when the provider could not be reached, `signOutIncomplete` follows. Never
 * throws: anything unexpected is reported as `sessionFailed`.
 */
export async function* signOut(
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, boolean> {
  return yield* reportingSessionFailures(signingOut(ports), false);
}
