import { describe, expect, it } from "vitest";
import { otherColorScheme, resolveColorScheme } from "./colorScheme";

describe("resolveColorScheme", () => {
  it("follows the system until the User chooses", () => {
    expect(resolveColorScheme(undefined, false)).toBe("light");
    expect(resolveColorScheme(undefined, true)).toBe("dark");
  });

  it("keeps the User's choice whatever the system prefers", () => {
    expect(resolveColorScheme("light", true)).toBe("light");
    expect(resolveColorScheme("dark", false)).toBe("dark");
  });
});

describe("otherColorScheme", () => {
  it("swaps light and dark", () => {
    expect(otherColorScheme("light")).toBe("dark");
    expect(otherColorScheme("dark")).toBe("light");
  });
});
