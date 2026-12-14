import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import type { SearchProps } from "./Search";
import {
  filtersButton,
  inWritings,
  passage,
  renderSearch,
  type SearchCall,
  searchState,
  searchWith,
} from "./testSearch";

describe("Search, opening a Passage", () => {
  it("opens a Passage the User picks", async () => {
    const { calls, result } = await renderSearch();

    await result.click();

    expect(calls).toStrictEqual([["open", inWritings("p1")]]);
  });

  it("shows the open Passage beside the results, which stay in view", async () => {
    const { calls, screen, result, panel } = await renderSearch(
      searchState({ passage: { state: "open", passage } }),
      { placement: "beside", headingLevel: 2 },
    );

    await expect
      .element(panel.getByRole("heading", { level: 2, name: passage.title }))
      .toBeVisible();
    await expect.element(panel.getByText("cling")).toBeVisible();
    await expect.element(panel.getByText(passage.source)).toBeVisible();
    await expect.element(result).toBeVisible();
    await expect.element(result).toHaveAttribute("aria-pressed", "true");
    await expect
      .element(screen.getByText("Showing 2 of 2 passages"))
      .toBeVisible();

    await panel.getByRole("button", { name: "Close passage" }).click();

    expect(calls).toStrictEqual([["close"]]);
  });

  it("shows the open Passage over the results, which return once it closes", async () => {
    const calls: SearchCall[] = [];
    const over: SearchProps = { placement: "over", headingLevel: 3 };
    const screen = await render(
      searchWith(
        calls,
        searchState({ passage: { state: "open", passage } }),
        over,
      ),
    );
    const panel = screen.getByRole("region", { name: passage.title });

    await expect
      .element(panel.getByRole("heading", { level: 3, name: passage.title }))
      .toBeVisible();
    await expect.element(screen.getByRole("list")).not.toBeInTheDocument();
    await expect
      .element(screen.getByText("Showing 2 of 2 passages"))
      .not.toBeInTheDocument();
    // The Search box and Filters stay.
    await expect
      .element(screen.getByRole("button", { name: filtersButton }))
      .toBeVisible();

    await panel.getByRole("button", { name: "Close passage" }).click();
    expect(calls).toStrictEqual([["close"]]);
    await screen.rerender(searchWith(calls, searchState(), over));

    await expect.element(panel).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: passage.title }))
      .toBeVisible();
  });

  it("hides the results over a Passage that is still opening", async () => {
    const { screen } = await renderSearch(
      searchState({ passage: { state: "loading", ref: inWritings("p1") } }),
      { placement: "over", headingLevel: 2 },
    );

    await expect
      .element(screen.getByRole("region", { name: "Passage" }))
      .toBeVisible();
    await expect.element(screen.getByText("Opening passage…")).toBeVisible();
    await expect.element(screen.getByRole("list")).not.toBeInTheDocument();
  });

  it("shows a Passage that is gone", async () => {
    const { screen, result } = await renderSearch(
      searchState({ passage: { state: "missing", ref: inWritings("p1") } }),
    );

    await expect
      .element(screen.getByText("This passage is no longer available."))
      .toBeVisible();
    await expect.element(result).toHaveAttribute("aria-pressed", "true");
  });

  it("shows why a Passage did not open, and tries again", async () => {
    const { calls, screen } = await renderSearch(
      searchState({
        passage: {
          state: "failed",
          ref: inWritings("p1"),
          message: "Could not open this passage.",
        },
      }),
    );

    const alert = screen
      .getByRole("region", { name: "Passage" })
      .getByRole("alert");
    await expect
      .element(alert.getByText("Could not open this passage."))
      .toBeVisible();
    await alert.getByRole("button", { name: "Try again" }).click();

    expect(calls).toStrictEqual([["retryPassage"]]);
  });
});
