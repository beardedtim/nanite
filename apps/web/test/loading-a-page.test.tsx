import {
  createInMemoryAppearance,
  createInMemoryIdentity,
  createInMemoryManifestApi,
} from "@nanite/adapters";
import { UiProvider } from "@nanite/components";
import { lazy, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { AuthedShell } from "../src/shell/AuthedShell";
import { PublicShell } from "../src/shell/PublicShell";
import { ColorSchemeStateProvider } from "../src/state/ColorSchemeStateProvider";
import { ManifestStateProvider } from "../src/state/ManifestStateProvider";
import { QueryStateProvider } from "../src/state/QueryStateProvider";
import { SessionStateProvider } from "../src/state/SessionStateProvider";
import { testUser } from "./renderApp";

// The real route table loads Notes too fast to see its fallback, so this
// renders each real shell (with the Session and Manifest it reads) around a
// lazy screen whose code never arrives.

const NeverLoads = lazy(() => new Promise<never>(() => undefined));

function renderAt(path: string, shell: ReactNode) {
  const location = memoryLocation({ path });
  const appearance = createInMemoryAppearance();
  return render(
    <UiProvider>
      <ColorSchemeStateProvider
        preferences={appearance.preferences}
        system={appearance.system}
      >
        <QueryStateProvider>
          <SessionStateProvider
            identity={createInMemoryIdentity({ user: testUser })}
          >
            <ManifestStateProvider manifest={createInMemoryManifestApi()}>
              <Router hook={location.hook}>{shell}</Router>
            </ManifestStateProvider>
          </SessionStateProvider>
        </QueryStateProvider>
      </ColorSchemeStateProvider>
    </UiProvider>,
  );
}

describe("a page whose code is still loading", () => {
  it("shows Loading… below the header of a public page", async () => {
    const screen = await renderAt(
      "/",
      <PublicShell>
        <NeverLoads />
      </PublicShell>,
    );

    await expect
      .element(screen.getByRole("navigation", { name: "Primary" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("main").getByRole("status"))
      .toHaveTextContent("Loading…");
  });

  it("shows Loading… below the header of a signed-in page, once the Manifest has loaded", async () => {
    const screen = await renderAt(
      "/notes",
      <AuthedShell section="notes">
        <NeverLoads />
      </AuthedShell>,
    );
    const nav = screen.getByRole("navigation", { name: "Primary" });

    // Section links come only from a loaded Manifest.
    await expect
      .element(nav.getByRole("link", { name: "Notes" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("main").getByRole("status"))
      .toHaveTextContent("Loading…");
  });
});
