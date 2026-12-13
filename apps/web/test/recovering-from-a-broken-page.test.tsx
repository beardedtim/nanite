import {
  createInMemoryAppearance,
  createInMemoryIdentity,
  createInMemoryManifestApi,
} from "@nanite/adapters";
import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { PublicShell } from "../src/shell/PublicShell";
import { ColorSchemeStateProvider } from "../src/state/ColorSchemeStateProvider";
import { ManifestStateProvider } from "../src/state/ManifestStateProvider";
import { QueryStateProvider } from "../src/state/QueryStateProvider";
import { SessionStateProvider } from "../src/state/SessionStateProvider";
import { BreaksAtBroken } from "./breaksAtBroken";

// The real route table has no way to break a screen without mocking its
// import, so this renders the real PublicShell (with the Session and the
// Manifest it reads) around a page that fails.

describe("when a page fails", () => {
  it("says so, offers a reload, and the navigation still works", async () => {
    const location = memoryLocation({ path: "/broken", record: true });
    const appearance = createInMemoryAppearance();
    const screen = await render(
      <UiProvider>
        <ColorSchemeStateProvider
          preferences={appearance.preferences}
          system={appearance.system}
        >
          <QueryStateProvider>
            <SessionStateProvider identity={createInMemoryIdentity()}>
              <ManifestStateProvider manifest={createInMemoryManifestApi()}>
                <Router hook={location.hook}>
                  <PublicShell>
                    <BreaksAtBroken />
                  </PublicShell>
                </Router>
              </ManifestStateProvider>
            </SessionStateProvider>
          </QueryStateProvider>
        </ColorSchemeStateProvider>
      </UiProvider>,
    );
    const alert = screen.getByRole("alert");

    await expect
      .element(alert.getByText("This page could not be shown."))
      .toBeVisible();
    await expect
      .element(alert.getByRole("button", { name: "Reload" }))
      .toBeVisible();

    await screen
      .getByRole("navigation", { name: "Primary" })
      .getByRole("link", { name: "About" })
      .click();

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Working page" }))
      .toBeVisible();
    await expect.element(alert).not.toBeInTheDocument();
    expect(location.history).toStrictEqual(["/broken", "/about"]);
  });
});
