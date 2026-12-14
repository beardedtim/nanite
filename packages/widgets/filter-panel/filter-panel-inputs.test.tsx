import { describe, expect, it } from "vitest";
import { type Locator, page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { FilterPanel } from "./FilterPanel";
import { type FilterPanelSetup, withFilterPanel } from "./testFilterPanel";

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

/** A year the Search is already filtered from. */
const appliedFrom = 300;

describe("FilterPanel inputs", () => {
  describe("a range", () => {
    function yearGroup(): Locator {
      return section("Writings").getByRole("group", { name: "Year" });
    }

    it("honours its bounds and step", async () => {
      await renderPanel();

      const from = yearGroup().getByRole("spinbutton", { name: "From" });
      await expect.element(from).toHaveAttribute("min", "0");
      await expect.element(from).toHaveAttribute("max", "2000");
      await expect.element(from).toHaveAttribute("step", "1");
    });

    it("applies on Enter, never while typing or on leaving the field", async () => {
      const { calls } = await renderPanel();

      await yearGroup().getByRole("spinbutton", { name: "From" }).fill("300");
      await userEvent.tab();
      await yearGroup().getByRole("spinbutton", { name: "To" }).fill("400");
      await userEvent.tab();
      expect(calls).toStrictEqual([]);

      await yearGroup().getByRole("spinbutton", { name: "To" }).click();
      await userEvent.keyboard("{Enter}");

      expect(calls).toStrictEqual([
        ["setFilter", "ccel", "year", { kind: "range", from: 300, to: 400 }],
      ]);
    });

    it("applies one end alone, or one year as both ends, on Apply", async () => {
      const { calls } = await renderPanel();

      const from = yearGroup().getByRole("spinbutton", { name: "From" });
      const to = yearGroup().getByRole("spinbutton", { name: "To" });
      const apply = yearGroup().getByRole("button", { name: "Apply" });
      await to.fill("400");
      await apply.click();
      await from.fill("380");
      await to.fill("380");
      await apply.click();

      expect(calls).toStrictEqual([
        ["setFilter", "ccel", "year", { kind: "range", from: null, to: 400 }],
        ["setFilter", "ccel", "year", { kind: "range", from: 380, to: 380 }],
      ]);
    });

    it("clears when applied with both ends empty", async () => {
      const { calls } = await renderPanel({
        filters: [
          {
            collectionId: "ccel",
            filters: { year: { kind: "range", from: appliedFrom, to: null } },
          },
        ],
      });

      const from = yearGroup().getByRole("spinbutton", { name: "From" });
      await expect.element(from).toHaveValue(appliedFrom);
      await from.fill("");
      await yearGroup().getByRole("button", { name: "Apply" }).click();

      expect(calls).toStrictEqual([["setFilter", "ccel", "year", null]]);
    });

    it("shows From above To as an error, and does not apply it", async () => {
      const { calls } = await renderPanel();

      await yearGroup().getByRole("spinbutton", { name: "From" }).fill("400");
      await yearGroup().getByRole("spinbutton", { name: "To" }).fill("300");
      await yearGroup().getByRole("button", { name: "Apply" }).click();

      await expect
        .element(yearGroup().getByRole("alert"))
        .toHaveTextContent("From can't be above To.");
      expect(calls).toStrictEqual([]);
    });

    it("drops edits not applied when the drawer closes", async () => {
      const { calls, screen } = await renderPanel({
        filters: [
          {
            collectionId: "ccel",
            filters: { year: { kind: "range", from: appliedFrom, to: null } },
          },
        ],
      });

      await yearGroup().getByRole("spinbutton", { name: "From" }).fill("123");
      await drawer.getByRole("button", { name: "Done" }).click();
      await expect.element(drawer).not.toBeInTheDocument();
      await screen.getByRole("button", { name: filtersButton }).click();

      await expect
        .element(yearGroup().getByRole("spinbutton", { name: "From" }))
        .toHaveValue(appliedFrom);
      expect(calls).toStrictEqual([]);
    });
  });

  describe("a text Filter", () => {
    function work(): Locator {
      return section("Writings").getByRole("textbox", { name: "Work" });
    }

    it("applies trimmed on Enter, never while typing", async () => {
      const { calls } = await renderPanel();

      await expect
        .element(work())
        .toHaveAttribute("placeholder", "Confessions");
      await work().fill("  City of God ");
      await userEvent.tab();
      expect(calls).toStrictEqual([]);
      await work().click();
      await userEvent.keyboard("{Enter}");

      expect(calls).toStrictEqual([
        ["setFilter", "ccel", "work", { kind: "text", value: "City of God" }],
      ]);
    });

    it("clears when blank text is applied", async () => {
      const { calls } = await renderPanel({
        filters: [
          {
            collectionId: "ccel",
            filters: { work: { kind: "text", value: "Confessions" } },
          },
        ],
      });

      await expect.element(work()).toHaveValue("Confessions");
      await work().fill("   ");
      await section("Writings")
        .getByRole("group", { name: "Work" })
        .getByRole("button", { name: "Apply" })
        .click();

      expect(calls).toStrictEqual([["setFilter", "ccel", "work", null]]);
    });
  });
});
