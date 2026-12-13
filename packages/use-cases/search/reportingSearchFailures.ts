import type { SearchEvent } from "./events";

/** What `whileActive` gives when the signal aborts first. */
export const aborted = Symbol("aborted");

/**
 * Waits for `work`, or for `signal` to abort, whichever comes first, so a
 * use-case ends promptly when its request is superseded, even if the port is
 * slow to notice. Stops listening for the abort once either settles.
 */
export function whileActive<Value>(
  work: Promise<Value>,
  signal: AbortSignal,
): Promise<Value | typeof aborted> {
  // If the abort wins the race, a later rejection must not go unhandled.
  work.catch(() => undefined);
  let onAbort = (): void => undefined;
  const abortion = new Promise<typeof aborted>((resolve) => {
    onAbort = () => resolve(aborted);
    if (signal.aborted) {
      onAbort();
    } else {
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
  return Promise.race([work, abortion]).finally(() =>
    signal.removeEventListener("abort", onAbort),
  );
}

/**
 * Runs a Search use-case so that it never throws, and so that it says
 * nothing once `signal` has aborted:
 *
 * - With `signal` already aborted, it yields nothing and returns `fallback`.
 * - Anything the use-case throws, including a caller's `throw()`, is reported
 *   as `failure`, and it returns `fallback`. With `signal` aborted by then,
 *   the failure is not reported: a superseded request is not a failure.
 *
 * `return()` is not covered: it abandons the use-case without an ending event.
 */
export async function* reportingSearchFailures<Returned>(
  events: AsyncGenerator<SearchEvent, Returned>,
  failure: SearchEvent,
  signal: AbortSignal,
  fallback: Returned,
): AsyncGenerator<SearchEvent, Returned> {
  if (signal.aborted) {
    return fallback;
  }
  try {
    return yield* events;
  } catch {
    // Reported below.
  }
  if (signal.aborted) {
    return fallback;
  }
  try {
    yield failure;
  } catch {
    // The failure is already reported: a throw now changes nothing.
  }
  return fallback;
}
