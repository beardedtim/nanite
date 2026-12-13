import { describe, expect, it } from "vitest";
import { systemAppearance } from "./systemAppearance";

describe("systemAppearance", () => {
  it("says what the browser prefers", () => {
    expect(systemAppearance.prefersDark()).toBe(
      matchMedia("(prefers-color-scheme: dark)").matches,
    );
  });

  it("subscribes and unsubscribes without calling back", () => {
    let calls = 0;
    const unsubscribe = systemAppearance.subscribe(() => {
      calls += 1;
    });
    unsubscribe();

    expect(calls).toBe(0);
  });
});
