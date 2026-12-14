import {
  createInMemoryIdentity,
  createInMemoryManifestApi,
} from "@nanite/adapters";
import type { Manifest } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import type { Locator } from "vitest/browser";
import { homeHeading, renderApp, testUser } from "./renderApp";

const alice = { id: "user-alice", name: "alice" };
const failedMessage =
  "Could not load the app. Check your connection, then try again.";
const sessionEndedMessage =
  "Your Session has ended. Sign out, then sign in again.";

/** The names of the links in `nav`, in order. */
function linkNames(nav: Locator): () => (string | null)[] {
  return () =>
    nav
      .getByRole("link")
      .elements()
      .map((link) => link.textContent);
}

describe("opening a signed-in page signed out", () => {
  it("asks the User to sign in, and comes back to the page and query", async () => {
    const identity = createInMemoryIdentity();
    const { screen } = await renderApp({ path: "/notes?x=1", identity });
    const main = screen.getByRole("main");
    const account = screen.getByRole("group", { name: "Account" });
    const prompt = screen.getByRole("heading", {
      level: 1,
      name: "Sign in to continue",
    });

    await expect.element(prompt).toBeVisible();
    await expect
      .element(main.getByText("Sign in to open Notes."))
      .toBeVisible();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .not.toBeInTheDocument();

    await main.getByRole("button", { name: "Sign in" }).click();

    expect(identity.redirects).toEqual(["/notes?x=1"]);
    await expect
      .element(main.getByRole("button", { name: "Signing in…" }))
      .toBeDisabled();
    await expect.element(prompt).toBeVisible();
    await expect
      .element(account.getByRole("button", { name: "Signing in…" }))
      .toBeDisabled();

    identity.comeBack();

    await expect
      .element(main.getByRole("button", { name: "Sign in" }))
      .toBeEnabled();
  });

  it("names the Assistant on its own page", async () => {
    const { screen } = await renderApp({
      path: "/assistant",
      identity: createInMemoryIdentity(),
    });

    await expect
      .element(screen.getByRole("main").getByText("Sign in to open Assistant."))
      .toBeVisible();
  });
});

describe("opening a signed-in page signed in", () => {
  it("shows the loading screen, with no navigation, until the Manifest loads", async () => {
    const manifest = createInMemoryManifestApi({ holding: true });
    const { screen } = await renderApp({ path: "/notes", manifest });
    const nav = screen.getByRole("navigation", { name: "Primary" });
    await expect.poll(() => manifest.calls).toBe(1);

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Loading…");
    await expect.element(nav).not.toBeInTheDocument();

    manifest.release();

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    await expect.element(nav).toBeVisible();
  });

  it("links only the Sections the Manifest lists, and shows Not found for the rest", async () => {
    const onlyAssistant: Manifest = {
      user: testUser,
      sections: ["assistant"],
      collections: [],
    };
    const { screen, goTo } = await renderApp({
      path: "/",
      manifest: createInMemoryManifestApi({ manifest: onlyAssistant }),
    });
    const nav = screen.getByRole("navigation", { name: "Primary" });

    await expect
      .element(nav.getByRole("link", { name: "Assistant" }))
      .toBeVisible();
    expect(linkNames(nav)()).toEqual(["Home", "Assistant", "About"]);
    await expect
      .element(nav.getByRole("link", { name: "Notes" }))
      .not.toBeInTheDocument();

    goTo("/notes");

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Not found" }))
      .toBeVisible();
    await expect.element(nav).toBeVisible();
  });

  it("names the User as the Manifest does, once it has loaded", async () => {
    const manifest = createInMemoryManifestApi({
      manifest: {
        user: { id: alice.id, name: "Alice Liddell" },
        sections: ["notes", "assistant"],
        collections: [],
      },
      holding: true,
    });
    const { screen } = await renderApp({
      path: "/",
      identity: createInMemoryIdentity({ user: alice }),
      manifest,
    });
    const account = screen.getByRole("group", { name: "Account" });
    await expect.element(account.getByText("alice")).toBeVisible();

    manifest.release();

    await expect.element(account.getByText("Alice Liddell")).toBeVisible();
    await expect.element(account.getByText("alice")).not.toBeInTheDocument();
  });
});

describe("public pages", () => {
  it.each(["/", "/about"])(
    "%s shows at once, linking no Section until the Manifest loads",
    async (path) => {
      const manifest = createInMemoryManifestApi({ holding: true });
      const { screen } = await renderApp({ path, manifest });
      const nav = screen.getByRole("navigation", { name: "Primary" });
      const heading = path === "/" ? homeHeading : "About";

      await expect
        .element(screen.getByRole("heading", { level: 1, name: heading }))
        .toBeVisible();
      await expect.poll(() => manifest.calls).toBe(1);
      expect(linkNames(nav)()).toEqual(["Home", "About"]);

      manifest.release();

      await expect
        .poll(linkNames(nav))
        .toEqual(["Home", "Notes", "Assistant", "Search", "About"]);
    },
  );

  it("shows no error, and no Section links, when the Manifest fails", async () => {
    const manifest = createInMemoryManifestApi({ failing: "unavailable" });
    const { screen, goTo } = await renderApp({ path: "/", manifest });
    const nav = screen.getByRole("navigation", { name: "Primary" });
    await expect
      .element(screen.getByRole("heading", { level: 1, name: homeHeading }))
      .toBeVisible();
    await expect.poll(() => manifest.calls).toBe(1);
    // A signed-in page shows the same failure, so it has arrived.
    goTo("/notes");
    await expect.element(screen.getByRole("alert")).toBeVisible();

    goTo("/");

    await expect
      .element(screen.getByRole("heading", { level: 1, name: homeHeading }))
      .toBeVisible();
    expect(linkNames(nav)()).toEqual(["Home", "About"]);
    await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
    expect(manifest.calls).toBe(1);
  });
});

describe("when the Manifest fails", () => {
  it("says the app could not load, with the header and Try again", async () => {
    const { screen } = await renderApp({
      path: "/notes",
      manifest: createInMemoryManifestApi({ failing: "unavailable" }),
    });
    const alert = screen.getByRole("main").getByRole("alert");

    await expect.element(alert.getByText(failedMessage)).toBeVisible();
    await expect
      .element(alert.getByRole("button", { name: "Try again" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("group", { name: "Account" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .not.toBeInTheDocument();
  });

  it("tells the User to sign in again when the API no longer accepts their Session", async () => {
    const { screen } = await renderApp({
      path: "/notes",
      manifest: createInMemoryManifestApi({ failing: "unauthorized" }),
    });

    await expect
      .element(screen.getByRole("alert").getByText(sessionEndedMessage))
      .toBeVisible();
    await expect
      .element(
        screen
          .getByRole("group", { name: "Account" })
          .getByRole("button", { name: "Sign out" }),
      )
      .toBeVisible();
  });

  it("shows the page after Try again, once the Manifest loads", async () => {
    const manifest = createInMemoryManifestApi({ failing: "unavailable" });
    const { screen } = await renderApp({ path: "/notes", manifest });
    const tryAgain = screen.getByRole("button", { name: "Try again" });
    await expect.element(tryAgain).toBeVisible();

    manifest.succeed();
    await tryAgain.click();

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
    await expect
      .element(
        screen
          .getByRole("navigation", { name: "Primary" })
          .getByRole("link", { name: "Notes" }),
      )
      .toBeVisible();
    expect(manifest.calls).toBe(2);
  });

  it("shows the loading screen, not the failure, while Try again loads", async () => {
    const manifest = createInMemoryManifestApi({ failing: "unavailable" });
    const { screen } = await renderApp({ path: "/notes", manifest });
    const tryAgain = screen.getByRole("button", { name: "Try again" });
    await expect.element(tryAgain).toBeVisible();

    manifest.succeed();
    manifest.hold();
    await tryAgain.click();

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Loading…");
    await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();

    manifest.release();

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
  });
});

describe("signing out on a signed-in page", () => {
  it("asks the User to sign in, and drops the Manifest's links", async () => {
    const { screen, manifest } = await renderApp({ path: "/notes" });
    const nav = screen.getByRole("navigation", { name: "Primary" });
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    await expect
      .element(nav.getByRole("link", { name: "Notes" }))
      .toBeVisible();

    await screen
      .getByRole("group", { name: "Account" })
      .getByRole("button", { name: "Sign out" })
      .click();

    await expect
      .element(
        screen.getByRole("heading", { level: 1, name: "Sign in to continue" }),
      )
      .toBeVisible();
    expect(linkNames(nav)()).toEqual(["Home", "About"]);
    expect(manifest.calls).toBe(1);
  });
});
