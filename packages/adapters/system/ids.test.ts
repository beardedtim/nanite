import { afterEach, describe, expect, it, vi } from "vitest";
import { randomIds } from "./ids";

const uuidV7 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const DRAWN_AT = Date.parse("2026-12-09T12:34:56.789Z");
/** The first 48 bits of a UUIDv7 are its Unix time in milliseconds. */
const TIMESTAMP_HEX_DIGITS = 12;
const DRAWS = 50;

const byCodeUnit = (a: string, b: string) => Number(a > b) - Number(a < b);

afterEach(() => {
  vi.useRealTimers();
});

describe("randomIds", () => {
  it("gives a different lowercase UUIDv7 every time", () => {
    const ids = Array.from({ length: DRAWS }, () => randomIds.next());

    for (const id of ids) {
      expect(id).toMatch(uuidV7);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("starts with the millisecond it was drawn in", () => {
    vi.useFakeTimers();
    vi.setSystemTime(DRAWN_AT);

    const id = randomIds.next();

    const timestamp = id.replaceAll("-", "").slice(0, TIMESTAMP_HEX_DIGITS);
    expect(Number.parseInt(timestamp, 16)).toBe(DRAWN_AT);
  });

  it("sorts IDs drawn in later milliseconds after earlier ones", () => {
    vi.useFakeTimers();
    vi.setSystemTime(DRAWN_AT);

    const ids: string[] = [];
    for (let draw = 0; draw < DRAWS; draw += 1) {
      ids.push(randomIds.next());
      vi.advanceTimersByTime(1);
    }

    expect([...ids].sort(byCodeUnit)).toEqual(ids);
  });
});
