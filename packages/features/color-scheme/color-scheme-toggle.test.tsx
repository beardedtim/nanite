import { UiProvider } from "@nanite/components";
import type { ColorScheme } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import {
  ColorSchemeContext,
  type ColorSchemeContract,
} from "./ColorSchemeContext";
import { ColorSchemeToggle } from "./ColorSchemeToggle";

function renderToggle(colorScheme: ColorScheme) {
  let toggles = 0;
  const contract: ColorSchemeContract = {
    colorScheme,
    toggle: () => {
      toggles += 1;
    },
  };
  const screen = render(
    <UiProvider>
      <ColorSchemeContext value={contract}>
        <ColorSchemeToggle />
      </ColorSchemeContext>
    </UiProvider>,
  );
  return { screen, toggles: () => toggles };
}

describe("ColorSchemeToggle", () => {
  it("is a Dark theme toggle, off while the app is light", async () => {
    const { screen } = renderToggle("light");

    await expect
      .element((await screen).getByRole("button", { name: "Dark theme" }))
      .toHaveAttribute("aria-pressed", "false");
  });

  it("is on while the app is dark", async () => {
    const { screen } = renderToggle("dark");

    await expect
      .element((await screen).getByRole("button", { name: "Dark theme" }))
      .toHaveAttribute("aria-pressed", "true");
  });

  it("asks its parent to switch when pressed", async () => {
    const { screen, toggles } = renderToggle("light");

    await (await screen).getByRole("button", { name: "Dark theme" }).click();

    expect(toggles()).toBe(1);
  });
});
