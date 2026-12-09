import { describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

describe("primary navigation", () => {
  it("takes the user to About and marks it as the current page", async () => {
    const { screen, url } = await renderApp({ path: "/" });
    const nav = screen.getByRole("navigation", { name: "Primary" });

    await nav.getByRole("link", { name: "About" }).click();

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "About" }))
      .toBeVisible();
    await expect
      .element(nav.getByRole("link", { name: "About" }))
      .toHaveAttribute("aria-current", "page");
    await expect
      .element(nav.getByRole("link", { name: "Home" }))
      .not.toHaveAttribute("aria-current");
    expect(url()).toBe("/about");
  });

  it("takes the user back Home", async () => {
    const { screen, url } = await renderApp({ path: "/about" });

    await screen
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Home" })
      .click();

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Home" }))
      .toBeVisible();
    expect(url()).toBe("/");
  });
});
