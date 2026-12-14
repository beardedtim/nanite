import { createInMemoryIdentity } from "@nanite/adapters";
import { describe, expect, it } from "vitest";
import { homeHeading, renderApp } from "./renderApp";

describe("starting from Home", () => {
  it("signed out, signs in to come back to Search", async () => {
    const identity = createInMemoryIdentity();
    const { screen } = await renderApp({ path: "/", identity });

    await screen
      .getByRole("main")
      .getByRole("button", { name: "Sign in to start reading" })
      .click();

    expect(identity.redirects).toEqual(["/search"]);
  });

  it("signed in, goes to Search", async () => {
    const { screen, url } = await renderApp({ path: "/" });
    const main = screen.getByRole("main");
    const search = main.getByRole("link", { name: "Search the Fathers" });

    await expect.element(search).toHaveAttribute("href", "/search");
    await expect
      .element(main.getByRole("button", { name: "Sign in to start reading" }))
      .not.toBeInTheDocument();

    await search.click();

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Search" }))
      .toBeVisible();
    expect(url()).toBe("/search");
  });

  it("offers neither while the Session is still being checked, or while signing in", async () => {
    const identity = createInMemoryIdentity({ holding: ["storedUser"] });
    const { screen } = await renderApp({ path: "/", identity });
    const main = screen.getByRole("main");
    const signIn = main.getByRole("button", {
      name: "Sign in to start reading",
    });
    const search = main.getByRole("link", { name: "Search the Fathers" });
    await expect
      .element(screen.getByRole("heading", { level: 1, name: homeHeading }))
      .toBeVisible();

    expect(signIn.elements()).toHaveLength(0);
    expect(search.elements()).toHaveLength(0);

    identity.release("storedUser");
    await signIn.click();

    await expect.element(signIn).not.toBeInTheDocument();
    expect(search.elements()).toHaveLength(0);
  });
});
