import { describe, expect, it } from "vitest";
import { createInMemoryAppearance } from "./inMemoryAppearance";

describe("createInMemoryAppearance", () => {
  it("keeps what it saves", () => {
    const appearance = createInMemoryAppearance();
    appearance.preferences.save("dark");

    expect(appearance.preferences.load()).toEqual({ ok: true, value: "dark" });
    expect(appearance.chosen()).toBe("dark");
  });

  it("tells subscribers when the system preference changes", () => {
    const appearance = createInMemoryAppearance();
    const seen: boolean[] = [];
    const unsubscribe = appearance.system.subscribe(() => {
      seen.push(appearance.system.prefersDark());
    });
    appearance.setPrefersDark(true);
    unsubscribe();
    appearance.setPrefersDark(false);

    expect(seen).toEqual([true]);
  });
});
