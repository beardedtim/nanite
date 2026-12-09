import type { Clock } from "@nanite/use-cases";

/** The machine's clock, in UTC ISO 8601 as the `Clock` port requires. */
export const systemClock: Clock = {
  now: () => new Date().toISOString(),
};
