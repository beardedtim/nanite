import type { Clock, IdGenerator } from "./ports";

/**
 * In-memory system ports and helpers shared by the use-case tests. Not
 * exported from the package.
 */

export const fixedNow = "2026-12-09T10:00:00.000Z";

export function fixedClock(now: string = fixedNow): Clock {
  return { now: () => now };
}

export function sequentialIds(prefix = "id"): IdGenerator {
  let count = 0;
  return {
    next: () => {
      count += 1;
      return `${prefix}-${count}`;
    },
  };
}

/** A clock whose time cannot be read. */
export const brokenClock: Clock = {
  now: () => {
    throw new Error("clock unavailable");
  },
};

/** An ID source that has run dry. */
export const brokenIds: IdGenerator = {
  next: () => {
    throw new Error("ids unavailable");
  },
};

/** Runs a use-case to the end, collecting what it yields and returns. */
export async function drain<Event, Returned>(
  generator: AsyncGenerator<Event, Returned>,
  events: Event[] = [],
): Promise<{ events: Event[]; result: Returned }> {
  const step = await generator.next();
  if (step.done === true) {
    return { events, result: step.value };
  }
  events.push(step.value);
  return drain(generator, events);
}
