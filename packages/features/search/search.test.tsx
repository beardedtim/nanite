import { UiProvider } from "@nanite/components";
import type { CollectionSearch } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Search } from "./Search";
import { SearchContext } from "./SearchContext";
import {
  bible,
  chooseFilter,
  fakeContract,
  loaded,
  options,
  renderSearch,
  type SearchCall,
  searchState,
  searchWith,
  writings,
} from "./testSearch";

// Opening a Passage has its own file: search-passages.

const idleText = "Search Writings and Bible.";

const idle = searchState({
  query: "",
  collections: [],
  results: { state: "idle" },
});

/** Both Collections, the Writings filtered to John Cassian. */
const byCassian: readonly CollectionSearch[] = [
  {
    collectionId: "ccel",
    filters: { author: { kind: "choice", value: "John Cassian" } },
  },
  { collectionId: "bible", filters: {} },
];

describe("Search", () => {
  it("invites a search of every Collection before the first, with no results", async () => {
    const { screen, box } = await renderSearch(idle);

    await expect.element(box).toHaveValue("");
    await expect.element(screen.getByText(idleText)).toBeVisible();
    await expect.element(screen.getByRole("list")).not.toBeInTheDocument();
  });

  it("says Search is unavailable when there are no Collections", async () => {
    const { screen } = await renderSearch(idle, undefined, []);

    await expect
      .element(screen.getByText("Search is unavailable right now."))
      .toBeVisible();
    await expect
      .element(screen.getByRole("textbox", { name: "Search passages" }))
      .not.toBeInTheDocument();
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
    const box = screen.getByRole("textbox", { name: "Search passages" });
    await expect.element(box).toHaveValue("prayer");

    await screen.rerender(searchWith(calls, searchState({ query: "grace" })));

    await expect.element(box).toHaveValue("grace");
  });

  it("adds and removes Collections", async () => {
    const { calls, screen } = await renderSearch(
      searchState({ collections: [{ collectionId: "ccel", filters: {} }] }),
    );
    const picker = screen.getByRole("group", { name: "Collections" });

    await picker.getByRole("button", { name: bible.label }).click();
    await expect
      .element(picker.getByRole("button", { name: writings.label }))
      .toHaveAttribute("aria-pressed", "true");

    expect(calls).toStrictEqual([["add", "bible"]]);
  });

  it("removes a Collection when several are chosen", async () => {
    const { calls, screen } = await renderSearch();

    await screen
      .getByRole("group", { name: "Collections" })
      .getByRole("button", { name: bible.label })
      .click();

    expect(calls).toStrictEqual([["remove", "bible"]]);
  });

  it("says it is searching", async () => {
    const { screen } = await renderSearch(
      searchState({ results: { state: "loading", options: null } }),
    );

    await expect.element(screen.getByText("Searching…")).toBeVisible();
    await expect.element(screen.getByText(idleText)).not.toBeInTheDocument();
  });

  it("keeps the Filters in force on screen while a Filter change reloads", async () => {
    const { screen } = await renderSearch(
      searchState({
        collections: byCassian,
        results: { state: "loading", options },
      }),
    );

    await expect.element(screen.getByText("Searching…")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Filters, 1 in force" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("list", { name: "Filters in force" }))
      .toHaveTextContent("Writings · Author: John Cassian");
  });

  it("lists the results, and filters them by Collection", async () => {
    const { calls, screen, result } = await renderSearch();

    await expect
      .element(screen.getByText("Showing 2 of 2 passages"))
      .toBeVisible();
    await expect.element(result).toHaveAttribute("aria-pressed", "false");
    await chooseFilter(screen, "Tradition", "Desert");

    expect(calls).toStrictEqual([
      ["setFilter", "ccel", "tradition", { kind: "choice", value: "Desert" }],
    ]);
  });

  it("clears every Filter at once", async () => {
    const { calls, screen } = await renderSearch(
      searchState({ collections: byCassian }),
    );

    await screen.getByRole("button", { name: "Clear filters" }).click();

    expect(calls).toStrictEqual([["clearFilters"]]);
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

  it("says when nothing matches the query with a Filter set", async () => {
    const { screen } = await renderSearch(
      searchState({
        query: "zzzz",
        collections: byCassian,
        results: loaded({ passages: [], total: 0 }),
      }),
    );

    await expect
      .element(screen.getByText("No passages match “zzzz” with these filters."))
      .toBeVisible();
  });

  it("shows why a search failed, and tries again", async () => {
    const { calls, screen } = await renderSearch(
      searchState({
        results: {
          state: "failed",
          message: "Could not search right now.",
          options: null,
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

  it("fails loudly without an actions provider", async () => {
    await expect(
      render(
        <UiProvider>
          <SearchContext value={fakeContract(searchState())}>
            <Search headingLevel={2} placement="beside" />
          </SearchContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useSearchActions must be used inside a <SearchActionsContext> provider",
    );
  });
});
