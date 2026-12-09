import { describe, expect, it } from "vitest";
import { systemClock } from "./clock";

describe("systemClock", () => {
  it("tells the current time as a UTC ISO 8601 string", () => {
    const before = Date.now();
    const now = systemClock.now();
    const after = Date.now();

    expect(new Date(now).toISOString()).toBe(now);
    expect(Date.parse(now)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(now)).toBeLessThanOrEqual(after);
  });
});
