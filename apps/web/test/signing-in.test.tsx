import { createInMemoryIdentity } from "@nanite/adapters";
import { describe, expect, it } from "vitest";
import { homeHeading, renderApp } from "./renderApp";

const alice = { id: "user-alice", name: "alice" };
const failure = "Signing in didn't work. Try again.";
const callbackPath = "/auth/callback?code=one-time&state=s1";

describe("signing in", () => {
  it("leaves for the sign-in page, to come back to the page and query the User was on", async () => {
    const identity = createInMemoryIdentity();
    const { screen } = await renderApp({ path: "/notes?x=1", identity });
    const account = screen.getByRole("group", { name: "Account" });

    await account.getByRole("button", { name: "Sign in" }).click();

    await expect
      .element(account.getByRole("button", { name: "Signing in…" }))
      .toBeDisabled();
    expect(identity.redirects).toEqual(["/notes?x=1"]);
  });

  it("offers Sign in again when the User comes Back from the sign-in page", async () => {
    const identity = createInMemoryIdentity();
    const { screen } = await renderApp({ path: "/notes", identity });
    const account = screen.getByRole("group", { name: "Account" });
    await account.getByRole("button", { name: "Sign in" }).click();
    await expect
      .element(account.getByRole("button", { name: "Signing in…" }))
      .toBeVisible();

    identity.comeBack();

    await expect
      .element(account.getByRole("button", { name: "Sign in" }))
      .toBeEnabled();
    await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
  });

  it("finishes signing in at the callback and returns to the page the User started on", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "/notes?x=1" },
      holding: ["handleSignInCallback"],
    });
    const { screen, url, history, manifest } = await renderApp({
      path: callbackPath,
      identity,
    });
    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Signing in…");

    identity.release("handleSignInCallback");

    const account = screen.getByRole("group", { name: "Account" });
    await expect.element(account.getByText("alice")).toBeVisible();
    await expect
      .element(account.getByRole("button", { name: "Sign out" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    expect(url()).toBe("/notes?x=1");
    // The callback URL, with its one-time code, is gone from the history.
    expect(history()).toEqual(["/notes?x=1"]);
    // Handled once, under StrictMode, then the stored Session was read.
    expect(identity.calls).toEqual(["handleSignInCallback", "storedUser"]);
    // Loaded once, after signing in: nothing remounted on the way.
    expect(manifest.calls).toBe(1);
  });

  it("ends signed in when the stored Session was read before the callback", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "/about" },
    });
    const { screen, url, goTo } = await renderApp({ path: "/", identity });
    const account = screen.getByRole("group", { name: "Account" });
    await expect
      .element(account.getByRole("button", { name: "Sign in" }))
      .toBeVisible();

    goTo(callbackPath);

    await expect.element(account.getByText("alice")).toBeVisible();
    await expect.poll(url).toBe("/about");
    expect(identity.calls).toEqual(["storedUser", "handleSignInCallback"]);
  });

  it("goes home, not off the site, when the callback's return path is unsafe", async () => {
    const identity = createInMemoryIdentity({
      callback: { user: alice, returnTo: "//evil.example" },
    });
    const { screen, url } = await renderApp({ path: callbackPath, identity });

    await expect
      .element(screen.getByRole("heading", { level: 1, name: homeHeading }))
      .toBeVisible();
    expect(url()).toBe("/");
  });

  it("says so, and links home, when the callback fails", async () => {
    // No callback to answer: the provider refuses it.
    const identity = createInMemoryIdentity();
    const { screen, url } = await renderApp({ path: callbackPath, identity });

    await expect
      .element(
        screen.getByRole("heading", {
          level: 1,
          name: "Signing in didn't work",
        }),
      )
      .toBeVisible();
    await expect
      .element(
        screen.getByRole("group", { name: "Account" }).getByRole("alert"),
      )
      .toHaveTextContent(failure);
    expect(url()).toBe(callbackPath);

    await screen.getByRole("link", { name: "Go to Home" }).click();

    await expect
      .element(screen.getByRole("heading", { level: 1, name: homeHeading }))
      .toBeVisible();
    expect(url()).toBe("/");
    // The failure stays in the header, with Sign in to try again.
    const account = screen.getByRole("group", { name: "Account" });
    await expect.element(account.getByRole("alert")).toHaveTextContent(failure);
    await account.getByRole("button", { name: "Sign in" }).click();
    await expect
      .element(account.getByRole("button", { name: "Signing in…" }))
      .toBeDisabled();
    expect(identity.redirects).toEqual(["/"]);
  });

  it("comes back to Home when the User signs in again from the failed callback page", async () => {
    const identity = createInMemoryIdentity();
    const { screen } = await renderApp({ path: callbackPath, identity });
    await expect
      .element(
        screen.getByRole("heading", {
          level: 1,
          name: "Signing in didn't work",
        }),
      )
      .toBeVisible();
    const account = screen.getByRole("group", { name: "Account" });

    await account.getByRole("button", { name: "Sign in" }).click();

    await expect
      .element(account.getByRole("button", { name: "Signing in…" }))
      .toBeDisabled();
    // Not the callback URL, whose one-time code has been used.
    expect(identity.redirects).toEqual(["/"]);
  });

  it("goes Home, still signed in, when a used callback is opened again", async () => {
    // Back after signing in reopens the callback: it fails, but the User is
    // still stored.
    const identity = createInMemoryIdentity({ user: alice });
    const { screen, url } = await renderApp({ path: callbackPath, identity });

    await expect
      .element(screen.getByRole("heading", { level: 1, name: homeHeading }))
      .toBeVisible();
    expect(url()).toBe("/");
    await expect
      .element(
        screen.getByRole("group", { name: "Account" }).getByText("alice"),
      )
      .toBeVisible();
  });
});

describe("a stored Session", () => {
  it("shows who the User is signed in as when the app opens", async () => {
    const identity = createInMemoryIdentity({ user: alice });
    const { screen } = await renderApp({ path: "/", identity });
    const account = screen.getByRole("group", { name: "Account" });

    await expect.element(account.getByText("alice")).toBeVisible();
    await expect
      .element(account.getByRole("button", { name: "Sign out" }))
      .toBeVisible();
  });
});

describe("signing out", () => {
  it("shows Sign in once the Session has ended", async () => {
    const identity = createInMemoryIdentity({ user: alice });
    const { screen } = await renderApp({ path: "/notes", identity });
    const account = screen.getByRole("group", { name: "Account" });

    await account.getByRole("button", { name: "Sign out" }).click();

    await expect
      .element(account.getByRole("button", { name: "Sign in" }))
      .toBeEnabled();
    await expect.element(account.getByText("alice")).not.toBeInTheDocument();
    expect(identity.calls).toContain("endSession");
    expect(identity.currentUser()).toBeUndefined();
  });

  it("shows Sign in, with no error, even when the provider cannot be reached", async () => {
    const identity = createInMemoryIdentity({
      user: alice,
      failing: ["endSession"],
    });
    const { screen } = await renderApp({ path: "/notes", identity });
    const account = screen.getByRole("group", { name: "Account" });

    await account.getByRole("button", { name: "Sign out" }).click();

    await expect
      .element(account.getByRole("button", { name: "Sign in" }))
      .toBeEnabled();
    await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
    expect(identity.currentUser()).toBeUndefined();
  });
});

describe("signing in again as the same User", () => {
  it("loads the Manifest again, without remounting the app", async () => {
    // Held, as the real callback waits on the provider: the app renders
    // while it completes, with no User signed in.
    const identity = createInMemoryIdentity({
      user: alice,
      callback: { user: alice, returnTo: "/" },
      holding: ["handleSignInCallback"],
    });
    const { screen, manifest, goTo, url } = await renderApp({
      path: "/",
      identity,
    });
    const notesLink = screen
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "Notes" });
    await expect.element(notesLink).toBeVisible();
    expect(manifest.calls).toBe(1);

    goTo(callbackPath);
    await expect.element(notesLink).not.toBeInTheDocument();

    identity.release("handleSignInCallback");

    await expect.poll(url).toBe("/");
    await expect.poll(() => manifest.calls).toBe(2);
    await expect.element(notesLink).toBeVisible();
    expect(identity.calls).toEqual(["storedUser", "handleSignInCallback"]);
  });
});
