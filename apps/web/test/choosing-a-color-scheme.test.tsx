import { createInMemoryAppearance } from "@nanite/adapters";
import { describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

/** The page colours a User sees: the theme's light and dark grounds. */
const lightPage = "rgb(243, 245, 240)";
const darkPage = "rgb(18, 23, 19)";

/** The page's background colour, as drawn. */
function pageColor(): string {
  return getComputedStyle(document.documentElement).backgroundColor;
}

describe("choosing a Color Scheme", () => {
  it("follows a light system until the User chooses", async () => {
    const { screen } = await renderApp({ path: "/" });

    await expect
      .element(screen.getByRole("button", { name: "Dark theme" }))
      .toHaveAttribute("aria-pressed", "false");
    await expect.poll(pageColor).toBe(lightPage);
  });

  it("follows a dark system, and the system's changes, until the User chooses", async () => {
    const appearance = createInMemoryAppearance({ prefersDark: true });
    const { screen } = await renderApp({ path: "/", appearance });
    const toggle = screen.getByRole("button", { name: "Dark theme" });

    await expect.element(toggle).toHaveAttribute("aria-pressed", "true");
    await expect.poll(pageColor).toBe(darkPage);

    appearance.setPrefersDark(false);

    await expect.element(toggle).toHaveAttribute("aria-pressed", "false");
    await expect.poll(pageColor).toBe(lightPage);
  });

  it("switches to dark, keeps the choice over the system's, and opens in it next time", async () => {
    const appearance = createInMemoryAppearance();
    const first = await renderApp({ path: "/", appearance });
    const toggle = first.screen.getByRole("button", { name: "Dark theme" });

    await toggle.click();

    await expect.element(toggle).toHaveAttribute("aria-pressed", "true");
    await expect.poll(pageColor).toBe(darkPage);
    expect(appearance.chosen()).toBe("dark");

    // The User chose, so the system no longer decides.
    appearance.setPrefersDark(false);
    await expect.element(toggle).toHaveAttribute("aria-pressed", "true");

    first.screen.unmount();
    const second = await renderApp({ path: "/about", appearance });

    await expect
      .element(second.screen.getByRole("button", { name: "Dark theme" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect.poll(pageColor).toBe(darkPage);
  });

  it("switches back to light", async () => {
    const appearance = createInMemoryAppearance({ chosen: "dark" });
    const { screen } = await renderApp({ path: "/", appearance });
    const toggle = screen.getByRole("button", { name: "Dark theme" });

    await toggle.click();

    await expect.element(toggle).toHaveAttribute("aria-pressed", "false");
    await expect.poll(pageColor).toBe(lightPage);
    expect(appearance.chosen()).toBe("light");
  });
});
