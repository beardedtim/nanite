import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Navigation } from "./Navigation";
import {
  type NavigationActions,
  NavigationActionsContext,
  NavigationContext,
  type NavigationContract,
} from "./NavigationContext";

/**
 * A feature's contract is its whole world, so a fake contract is the right
 * seam here. Record what the feature asks its parent to do.
 */
function fakeNavigation(overrides: Partial<NavigationContract> = {}) {
  const navigatedTo: string[] = [];
  const contract: NavigationContract = {
    links: [
      { href: "/", label: "Home" },
      { href: "/about", label: "About" },
    ],
    currentPath: "/",
    ...overrides,
  };
  const actions: NavigationActions = {
    navigate: (to) => {
      navigatedTo.push(to);
    },
  };
  return { contract, actions, navigatedTo };
}

async function renderNavigation({
  contract,
  actions,
}: {
  readonly contract: NavigationContract;
  readonly actions: NavigationActions;
}) {
  const screen = await render(
    <UiProvider>
      <NavigationContext value={contract}>
        <NavigationActionsContext value={actions}>
          <Navigation />
        </NavigationActionsContext>
      </NavigationContext>
    </UiProvider>,
  );
  return screen.getByRole("navigation", { name: "Primary" });
}

describe("Navigation", () => {
  it("shows a link for every destination it is given", async () => {
    const navigation = fakeNavigation();
    const nav = await renderNavigation(navigation);

    await expect
      .element(nav.getByRole("link", { name: "Home" }))
      .toHaveAttribute("href", "/");
    await expect
      .element(nav.getByRole("link", { name: "About" }))
      .toHaveAttribute("href", "/about");
  });

  it("marks the current page", async () => {
    const navigation = fakeNavigation({ currentPath: "/about" });
    const nav = await renderNavigation(navigation);

    await expect
      .element(nav.getByRole("link", { name: "About" }))
      .toHaveAttribute("aria-current", "page");
    await expect
      .element(nav.getByRole("link", { name: "Home" }))
      .not.toHaveAttribute("aria-current");
  });

  it("marks the section of a page below it as current", async () => {
    const navigation = fakeNavigation({
      links: [
        { href: "/", label: "Home" },
        { href: "/notes", label: "Notes" },
      ],
      currentPath: "/notes/abc",
    });
    const nav = await renderNavigation(navigation);

    await expect
      .element(nav.getByRole("link", { name: "Notes" }))
      .toHaveAttribute("aria-current", "page");
    await expect
      .element(nav.getByRole("link", { name: "Home" }))
      .not.toHaveAttribute("aria-current");
  });

  it("does not mark a link whose path only starts the same", async () => {
    const navigation = fakeNavigation({
      links: [{ href: "/notes", label: "Notes" }],
      currentPath: "/notesbook",
    });
    const nav = await renderNavigation(navigation);

    await expect
      .element(nav.getByRole("link", { name: "Notes" }))
      .not.toHaveAttribute("aria-current");
  });

  it("asks its parent to navigate instead of reloading the page", async () => {
    const { navigatedTo, ...navigation } = fakeNavigation();
    const nav = await renderNavigation(navigation);

    await nav.getByRole("link", { name: "About" }).click();

    expect(navigatedTo).toStrictEqual(["/about"]);
  });
});
