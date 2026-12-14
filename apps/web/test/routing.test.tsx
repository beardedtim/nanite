import { describe, expect, it } from "vitest";
import { homeHeading, renderApp } from "./renderApp";

describe("opening a URL directly", () => {
  it.each([
    { path: "/", heading: homeHeading },
    { path: "/about", heading: "About" },
    { path: "/notes", heading: "Notes" },
    { path: "/notes/some-note", heading: "Notes" },
  ])("$path shows the $heading page", async ({ path, heading }) => {
    const { screen } = await renderApp({ path });

    await expect
      .element(screen.getByRole("heading", { level: 1, name: heading }))
      .toBeVisible();
  });

  it("an unknown URL shows Not found, with the navigation still available", async () => {
    const { screen } = await renderApp({ path: "/no-such-page" });

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Not found" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("navigation", { name: "Primary" }))
      .toBeVisible();
  });
});
