import { describe, expect, it } from "vitest";
import { gatedAssistant } from "./assistantFakes";
import { homeHeading, renderApp } from "./renderApp";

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
      .element(screen.getByRole("heading", { level: 1, name: homeHeading }))
      .toBeVisible();
    expect(url()).toBe("/");
  });

  it("takes the user to the Assistant and marks it as the current page", async () => {
    const { screen, url } = await renderApp({ path: "/" });
    const nav = screen.getByRole("navigation", { name: "Primary" });
    // Section links come from the Manifest, once it has loaded.
    await expect
      .element(nav.getByRole("link", { name: "Assistant" }))
      .toBeVisible();

    await nav.getByRole("link", { name: "Assistant" }).click();

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Assistant" }))
      .toBeVisible();
    await expect
      .element(nav.getByRole("link", { name: "Assistant" }))
      .toHaveAttribute("aria-current", "page");
    await expect
      .element(screen.getByRole("textbox", { name: "Message" }))
      .toBeVisible();
    expect(url()).toBe("/assistant");
  });

  it("keeps the Conversation, and lets its Reply finish, while the user visits Notes", async () => {
    const { assistant, release } = gatedAssistant("It is", " 4.");
    const { screen } = await renderApp({ path: "/assistant", assistant });
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const log = screen.getByRole("log", { name: "Conversation" });

    await screen.getByRole("textbox", { name: "Message" }).fill("2 + 2?");
    await screen.getByRole("button", { name: "Send" }).click();
    await expect
      .element(log.getByRole("article", { name: "Assistant" }))
      .toMatchTextContent("It is");

    await nav.getByRole("link", { name: "Notes" }).click();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    release();
    await nav.getByRole("link", { name: "Assistant" }).click();

    await expect
      .element(log.getByRole("article", { name: "User" }))
      .toMatchTextContent("2 + 2?");
    await expect
      .element(log.getByRole("article", { name: "Assistant" }))
      .toMatchTextContent("It is 4.");
    await expect
      .element(screen.getByRole("button", { name: "Send" }))
      .toBeVisible();
  });
});
