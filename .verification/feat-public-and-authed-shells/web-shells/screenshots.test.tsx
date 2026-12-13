// Copied into apps/web/test/ by screenshots.sh, run there, then removed.
// Saves screenshots of the shells' states into this evidence folder.
import {
  createInMemoryIdentity,
  createInMemoryManifestApi,
} from "@nanite/adapters";
import { describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { renderApp } from "./renderApp";

const evidence = "../../../.verification/feat-public-and-authed-shells/web-shells";

describe("screenshots", () => {
  it("01 sign-in prompt", async () => {
    await page.viewport(1024, 600);
    const { screen } = await renderApp({
      path: "/notes",
      identity: createInMemoryIdentity(),
    });
    await expect
      .element(screen.getByRole("heading", { name: "Sign in to continue" }))
      .toBeVisible();
    await page.screenshot({ path: `${evidence}/01-sign-in-prompt.png` });
  });

  it("02 signing in", async () => {
    await page.viewport(1024, 600);
    const { screen } = await renderApp({
      path: "/notes",
      identity: createInMemoryIdentity(),
    });
    await screen.getByRole("main").getByRole("button", { name: "Sign in" }).click();
    await expect
      .element(screen.getByRole("main").getByRole("button", { name: "Signing in…" }))
      .toBeDisabled();
    await page.screenshot({ path: `${evidence}/02-signing-in.png` });
  });

  it("03 loading screen", async () => {
    await page.viewport(1024, 600);
    const manifest = createInMemoryManifestApi({ holding: true });
    const { screen } = await renderApp({ path: "/notes", manifest });
    await expect.poll(() => manifest.calls).toBe(1);
    await expect.element(screen.getByRole("status")).toHaveTextContent("Loading…");
    await page.screenshot({ path: `${evidence}/03-loading-screen.png` });
  });

  it("04 failed Manifest", async () => {
    await page.viewport(1024, 600);
    const { screen } = await renderApp({
      path: "/notes",
      manifest: createInMemoryManifestApi({ failing: "unavailable" }),
    });
    await expect
      .element(screen.getByRole("button", { name: "Try again" }))
      .toBeVisible();
    await page.screenshot({ path: `${evidence}/04-failed-manifest.png` });
  });

  it("05 loaded signed-in page", async () => {
    await page.viewport(1024, 600);
    const { screen } = await renderApp({
      path: "/notes",
      identity: createInMemoryIdentity({ user: { id: "user-alice", name: "alice" } }),
      manifest: createInMemoryManifestApi({
        manifest: {
          user: { id: "user-alice", name: "Alice Liddell" },
          sections: ["notes", "assistant"],
        },
      }),
    });
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    await page.screenshot({ path: `${evidence}/05-loaded-notes.png` });
  });

  it("06 public page, Manifest failed", async () => {
    await page.viewport(1024, 600);
    const { screen } = await renderApp({
      path: "/",
      manifest: createInMemoryManifestApi({ failing: "unavailable" }),
    });
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Home" }))
      .toBeVisible();
    await page.screenshot({ path: `${evidence}/06-home-manifest-failed.png` });
  });
});
