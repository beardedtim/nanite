import type { NotesEvent } from "./events";

/** What the User sees when a notes use-case fails in a way it did not expect. */
export const unexpectedNotesFailure = "Something went wrong with your notes.";

/**
 * Runs a notes use-case so that it never throws: anything it throws, including
 * a caller's `throw()`, is reported as `notesFailed` and it returns `fallback`.
 * A throw after a write has stored its note is still reported as a failure.
 * `return()` is not covered: it abandons the use-case without an ending event.
 */
export async function* reportingFailures<Returned>(
  events: AsyncGenerator<NotesEvent, Returned>,
  fallback: Returned,
): AsyncGenerator<NotesEvent, Returned> {
  try {
    return yield* events;
  } catch {
    // Reported below.
  }
  try {
    yield { type: "notesFailed", message: unexpectedNotesFailure };
  } catch {
    // The failure is already reported: a throw now changes nothing.
  }
  return fallback;
}
