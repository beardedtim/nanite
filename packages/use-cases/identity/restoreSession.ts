import type { IdentityEvent } from "./events";
import type { IdentityPorts } from "./ports";
import {
  reportingSessionFailures,
  unexpectedSessionFailure,
} from "./reportingSessionFailures";
import type { SignedInUser } from "./user";

async function* restoring(
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, SignedInUser | undefined> {
  const stored = await ports.identity.storedUser();
  if (!stored.ok) {
    yield { type: "sessionFailed", message: unexpectedSessionFailure };
    return undefined;
  }
  const user = stored.value;
  if (user === undefined) {
    yield { type: "noSessionFound" };
    return undefined;
  }
  yield { type: "sessionRestored", user };
  return user;
}

/**
 * Reads the stored session. Returns its User, or `undefined` when there is
 * none or it cannot be read. Never throws: a failure is reported as
 * `sessionFailed`.
 */
export async function* restoreSession(
  ports: IdentityPorts,
): AsyncGenerator<IdentityEvent, SignedInUser | undefined> {
  return yield* reportingSessionFailures(restoring(ports), undefined);
}
