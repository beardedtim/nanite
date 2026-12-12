import type { IdentityEvent } from "./events";

/** What the User sees when signing in, or anything around it, fails. */
export const unexpectedSessionFailure = "Signing in didn't work. Try again.";

/**
 * Runs an identity use-case so that it never throws: anything it throws,
 * including a caller's `throw()`, is reported as `sessionFailed` and it
 * returns `fallback`. `return()` is not covered: it abandons the use-case
 * without an ending event.
 */
export async function* reportingSessionFailures<Returned>(
  events: AsyncGenerator<IdentityEvent, Returned>,
  fallback: Returned,
): AsyncGenerator<IdentityEvent, Returned> {
  try {
    return yield* events;
  } catch {
    // Reported below.
  }
  try {
    yield { type: "sessionFailed", message: unexpectedSessionFailure };
  } catch {
    // The failure is already reported: a throw now changes nothing.
  }
  return fallback;
}
