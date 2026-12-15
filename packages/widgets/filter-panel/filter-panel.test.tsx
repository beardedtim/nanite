import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { type Locator, page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { FilterPanel } from "./FilterPanel";
import {
  bible,
  type FilterPanelSetup,
  sefaria,
  withFilterPanel,
  withoutFilterPanelActions,
} from "./testFilterPanel";

// Chakra portals the drawer into document.body, outside the render container.
const drawer = page.getByRole("dialog", { name: "Filters" });
const filtersButton = /^Filters/u;

/** The FilterPanel with its parent faked one level up, drawer closed. */
async function renderClosed(setup: FilterPanelSetup = {}) {
  const { calls, element } = withFilterPanel(<FilterPanel />, setup);
  const screen = await render(element);
  return { calls, screen };
}

/** The FilterPanel with its parent faked, and its drawer open. */
async function renderPanel(setup: FilterPanelSetup = {}) {
  const rendered = await renderClosed(setup);
  await rendered.screen.getByRole("button", { name: filtersButton }).click();
  return rendered;
}

function section(name: string): Locator {
  return drawer.getByRole("region", { name });
}

async function optionsOf(select: Locator): Promise<string[]> {
  const options = await select.getByRole("option").all();
  return options.map((each) => each.element().textContent ?? "");
}

const indent = "   ";

describe("FilterPanel", () => {
  it("shows a Filters button, counting the Filters in force", async () => {
    const { screen } = await renderClosed({
      filters: [
        {
          collectionId: "ccel",
          filters: {
            author: { kind: "choice", value: "augustine" },
            year: { kind: "range", from: 300, to: null },
          },
        },
        {
          collectionId: "bible",
          filters: { translation: { kind: "choice", value: "kjv" } },
        },
      ],
    });

    await expect
      .element(screen.getByRole("button", { name: "Filters, 3 in force" }))
      .toBeVisible();
    await expect.element(drawer).not.toBeInTheDocument();
  });

  it("has a section per Collection, headed by its label, in order", async () => {
    await renderPanel();

    await expect.element(drawer).toBeVisible();
    const headings = drawer.getByRole("heading", { level: 3 });
    await expect.element(headings.nth(0)).toHaveTextContent("Writings");
    await expect.element(headings.nth(1)).toHaveTextContent("Bible");
    await expect.element(headings.nth(2)).toHaveTextContent("Sefaria");
    await expect
      .element(section("Sefaria").getByText("No filters for Sefaria."))
      .toBeVisible();
    await expect
      .element(section("Writings").getByText("No filters for Writings."))
      .not.toBeInTheDocument();
  });

  it("is hidden when no Collection offers a Filter", async () => {
    const { screen } = await renderClosed({ collections: [sefaria] });

    await expect.element(screen.getByRole("button")).not.toBeInTheDocument();
  });

  describe("a choice", () => {
    it("offers any value, then each option with its count, children indented under their parent", async () => {
      await renderPanel();

      const tradition = section("Writings").getByRole("combobox", {
        name: "Tradition",
      });
      await expect.element(tradition).toHaveDisplayValue("Any tradition");
      await expect
        .element(tradition)
        .toHaveAccessibleDescription("Editorial sections are left out.");
      expect(await optionsOf(tradition)).toStrictEqual([
        "Any tradition",
        "Latin · 5",
        "Protestant · 3",
        `${indent}Anglican · 2`,
        `${indent}Lutheran · 1`,
      ]);
    });

    it("offers its fixed options before the first page", async () => {
      await renderPanel({ options: null });

      const translation = section("Bible").getByRole("combobox", {
        name: "Translation",
      });
      expect(await optionsOf(translation)).toStrictEqual([
        "Any translation",
        "King James Version",
        "New International Version",
      ]);
      await expect
        .element(section("Writings").getByRole("combobox"))
        .not.toBeInTheDocument();
    });

    it("applies at once, by the option's value, and clears on any", async () => {
      const { calls } = await renderPanel({
        filters: [
          {
            collectionId: "ccel",
            filters: { author: { kind: "choice", value: "augustine" } },
          },
        ],
      });

      const writingsSection = section("Writings");
      await writingsSection
        .getByRole("combobox", { name: "Tradition" })
        .selectOptions("Protestant · 3");
      await writingsSection
        .getByRole("combobox", { name: "Author" })
        .selectOptions("Any author");

      expect(calls).toStrictEqual([
        [
          "setFilter",
          "ccel",
          "tradition",
          { kind: "choice", value: "protestant" },
        ],
        ["setFilter", "ccel", "author", null],
      ]);
    });

    it("keeps a chosen value the options no longer offer", async () => {
      await renderPanel({
        filters: [
          {
            collectionId: "ccel",
            filters: { author: { kind: "choice", value: "origen" } },
          },
        ],
        options: { ccel: { author: [] } },
      });

      const author = section("Writings").getByRole("combobox", {
        name: "Author",
      });
      await expect.element(author).toHaveDisplayValue("origen");
      expect(await optionsOf(author)).toStrictEqual(["Any author", "origen"]);
      await expect
        .element(
          section("Writings").getByRole("combobox", { name: "Tradition" }),
        )
        .not.toBeInTheDocument();
    });
  });

  it("shows only the chosen Collections it is given", async () => {
    await renderPanel({ collections: [bible] });

    await expect.element(section("Bible")).toBeVisible();
    await expect.element(section("Writings")).not.toBeInTheDocument();
    await expect
      .element(drawer.getByRole("heading", { name: "Writings" }))
      .not.toBeInTheDocument();
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <FilterPanel />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useFilterPanel must be used inside a <FilterPanelContext> provider",
    );
  });

  it("fails loudly without an actions provider", async () => {
    await expect(
      render(withoutFilterPanelActions(<FilterPanel />)),
    ).rejects.toThrow(
      "useFilterPanelActions must be used inside a <FilterPanelActionsContext> provider",
    );
  });
});
