import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Search } from "./Search";
import {
  anyFilters,
  facets,
  loaded,
  renderSearch,
  type SearchCall,
  searchState,
  searchWith,
} from "./testSearch";

// Opening a Passage has its own file: search-passages.

const idleText =
  "Search the writings of the Church Fathers and the Desert Fathers.";

const idle = searchState({ query: "", results: { state: "idle" } });

describe("Search", () => {
  it("invites a search before the first, with no Filters or results", async () => {
    const { screen, box } = await renderSearch(idle);

    await expect.element(box).toHaveValue("");
    await expect.element(screen.getByText(idleText)).toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: "Author" }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByRole("list")).not.toBeInTheDocument();
  });

  it("searches for what the User typed, and ignores a blank search", async () => {
    const { calls, box, searchButton } = await renderSearch(idle);

    await box.fill("   ");
    await searchButton.click();
    expect(calls).toStrictEqual([]);

    await box.fill(" prayer ");
    await searchButton.click();
    expect(calls).toStrictEqual([["search", "prayer"]]);
  });

  it("shows the query last searched for, and takes up a new one", async () => {
    const calls: SearchCall[] = [];
    const screen = await render(searchWith(calls, searchState()));
    const box = screen.getByRole("textbox", { name: "Search the Fathers" });
    await expect.element(box).toHaveValue("prayer");

    await screen.rerender(searchWith(calls, searchState({ query: "grace" })));

    await expect.element(box).toHaveValue("grace");
  });

  it("says it is searching, without Filters before any results", async () => {
    const { screen } = await renderSearch(
      searchState({ results: { state: "loading", facets: null } }),
    );

    await expect.element(screen.getByText("Searching…")).toBeVisible();
    await expect.element(screen.getByText(idleText)).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("combobox", { name: "Author" }))
      .not.toBeInTheDocument();
  });

  it("keeps the Filters on screen while a Filter change reloads", async () => {
    const { screen } = await renderSearch(
      searchState({
        filters: { ...anyFilters, author: "John Cassian" },
        results: { state: "loading", facets },
      }),
    );

    await expect.element(screen.getByText("Searching…")).toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: "Author" }))
      .toHaveDisplayValue("John Cassian · 1");
  });

  it("lists the results, and filters them", async () => {
    const { calls, screen, result } = await renderSearch();

    await expect
      .element(screen.getByText("Showing 2 of 2 passages"))
      .toBeVisible();
    await expect.element(result).toHaveAttribute("aria-pressed", "false");
    await screen
      .getByRole("combobox", { name: "Tradition" })
      .selectOptions("Desert");
    await screen.getByRole("combobox", { name: "Type" }).selectOptions("Bible");
    await screen
      .getByRole("combobox", { name: "Author" })
      .selectOptions("John Cassian · 1");

    expect(calls).toStrictEqual([
      ["filter", { ...anyFilters, tradition: "Desert" }],
      ["filter", { ...anyFilters, type: "bible" }],
      ["filter", { ...anyFilters, author: "John Cassian" }],
    ]);
  });

  it("says when nothing matches the query", async () => {
    const { screen } = await renderSearch(
      searchState({
        query: "zzzz",
        results: loaded({ passages: [], total: 0 }),
      }),
    );

    await expect
      .element(screen.getByText("No passages match “zzzz”."))
      .toBeVisible();
  });

  it.each([
    ["type", { type: "bible" }],
    ["author", { author: "John Cassian" }],
    ["era", { era: "Nicene" }],
    ["tradition", { tradition: "Desert" }],
  ])(
    "says when nothing matches the query with the %s Filter set",
    async (_, set) => {
      const { screen } = await renderSearch(
        searchState({
          query: "zzzz",
          filters: { ...anyFilters, ...set },
          results: loaded({ passages: [], total: 0 }),
        }),
      );

      await expect
        .element(
          screen.getByText("No passages match “zzzz” with these filters."),
        )
        .toBeVisible();
    },
  );

  it("shows why a search failed, and tries again", async () => {
    const { calls, screen } = await renderSearch(
      searchState({
        results: {
          state: "failed",
          message: "Could not search right now.",
          facets: null,
        },
      }),
    );

    const alert = screen.getByRole("alert");
    await expect
      .element(alert.getByText("Could not search right now."))
      .toBeVisible();
    await alert.getByRole("button", { name: "Try again" }).click();

    expect(calls).toStrictEqual([["retry"]]);
  });

  it("loads more, and shows why more could not load", async () => {
    const { calls, screen } = await renderSearch(
      searchState({
        results: loaded({
          total: 12,
          next: "cursor-2",
          more: { state: "failed", message: "Could not load more passages." },
        }),
      }),
    );

    const alert = screen.getByRole("alert");
    await expect
      .element(alert.getByText("Could not load more passages."))
      .toBeVisible();
    await alert.getByRole("button", { name: "Try again" }).click();
    await screen.getByRole("button", { name: "Load more" }).click();

    expect(calls).toStrictEqual([["loadMore"], ["loadMore"]]);
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <Search headingLevel={2} placement="beside" />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useSearch must be used inside a <SearchContext> provider",
    );
  });
});
