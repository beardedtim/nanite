import type { ManifestEvent } from "./events";

/**
 * What the User sees when the Manifest cannot be loaded: the API cannot be
 * reached or sent something unreadable, or something went wrong that no one
 * expected.
 */
export const manifestFailedMessage =
  "Could not load the app. Check your connection, then try again.";

/**
 * Runs a Manifest use-case so that it never throws: anything it throws,
 * including a caller's `throw()`, is reported as `manifestFailed` and it
 * returns `fallback`. `return()` is not covered: it abandons the use-case
 * without an ending event.
 */
export async function* reportingManifestFailures<Returned>(
  events: AsyncGenerator<ManifestEvent, Returned>,
  fallback: Returned,
): AsyncGenerator<ManifestEvent, Returned> {
  try {
    return yield* events;
  } catch {
    // Reported below.
  }
  try {
    yield { type: "manifestFailed", message: manifestFailedMessage };
  } catch {
    // The failure is already reported: a throw now changes nothing.
  }
  return fallback;
}
