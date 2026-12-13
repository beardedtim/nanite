import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { FakeSearchParent } from "./FakeSearchParent";
import {
  passage,
  type SearchCall,
  searchState,
  searchWith,
} from "./testSearch";

// Where the User is left as a Passage opens and closes, and what a new search
// does to an open Passage.

const phone = { width: 390, height: 844 };
const desktop = { width: 1280, height: 800 };

async function renderOpening(placement: "beside" | "over") {
  const calls: SearchCall[] = [];
  const screen = await render(
    <FakeSearchParent calls={calls} placement={placement} />,
  );
  const farDown = screen.getByRole("button", { name: "Passage 25" });
  await farDown.element().scrollIntoView({ block: "center" });
  return { calls, screen, farDown };
}

describe("Search, returning from a Passage", () => {
  it("over the results: opening shows the Passage, and closing returns to the Passage in the list", async () => {
    await page.viewport(phone.width, phone.height);
    const { calls, screen, farDown } = await renderOpening("over");

    await farDown.click();

    const panel = screen.getByRole("region", { name: "Passage 25" });
    await expect.element(panel).toHaveFocus();
    // The Passage is taller than the screen: the User starts at its title.
    await expect
      .element(panel.getByRole("heading", { name: "Passage 25" }))
      .toBeInViewport();
    await expect.element(screen.getByRole("list")).not.toBeInTheDocument();

    await panel.getByRole("button", { name: "Close passage" }).click();

    const back = screen.getByRole("button", { name: "Passage 25" });
    await expect.element(back).toHaveFocus();
    await expect.element(back).toBeInViewport();
    expect(calls).toStrictEqual([["open", "m25"], ["close"]]);
  });

  it("beside the results: a Passage opened far down is in view, and closing returns focus to it", async () => {
    await page.viewport(desktop.width, desktop.height);
    const { screen, farDown } = await renderOpening("beside");

    await farDown.click();

    const panel = screen.getByRole("region", { name: "Passage 25" });
    await expect.element(panel).toHaveFocus();
    await expect
      .element(panel.getByRole("heading", { name: "Passage 25" }))
      .toBeInViewport();
    await expect.element(farDown).toBeInViewport();

    await panel.getByRole("button", { name: "Close passage" }).click();

    await expect.element(panel).not.toBeInTheDocument();
    await expect.element(farDown).toHaveFocus();
    await expect.element(farDown).toBeInViewport();
  });

  it("over the results: a new search or Filter closes the Passage first, so the new results show", async () => {
    const calls: SearchCall[] = [];
    const screen = await render(
      searchWith(calls, searchState({ passage: { state: "open", passage } }), {
        placement: "over",
        headingLevel: 2,
      }),
    );

    await screen
      .getByRole("textbox", { name: "Search the Fathers" })
      .fill("grace");
    await userEvent.keyboard("{Enter}");
    await screen.getByRole("combobox", { name: "Era" }).selectOptions("Nicene");

    expect(calls).toStrictEqual([
      ["close"],
      ["search", "grace"],
      ["close"],
      ["filter", { author: null, era: "Nicene", sect: null }],
    ]);
  });

  it("beside the results: a new search or Filter keeps the Passage open", async () => {
    const calls: SearchCall[] = [];
    const screen = await render(
      searchWith(calls, searchState({ passage: { state: "open", passage } }), {
        placement: "beside",
        headingLevel: 2,
      }),
    );

    await screen
      .getByRole("textbox", { name: "Search the Fathers" })
      .fill("grace");
    await userEvent.keyboard("{Enter}");
    await screen.getByRole("combobox", { name: "Era" }).selectOptions("Nicene");

    expect(calls).toStrictEqual([
      ["search", "grace"],
      ["filter", { author: null, era: "Nicene", sect: null }],
    ]);
  });
});
