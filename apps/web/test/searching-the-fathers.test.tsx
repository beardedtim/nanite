import { createInMemorySearch } from "@nanite/adapters";
import { describe, expect, it } from "vitest";
import { augustineOnGod, idleText, matches, openSearch } from "./searchFakes";

const tertullianOnPrayer =
  /^Tertullian · On Prayer · Ante-Nicene \(c\. 150–325\) .+/u;

describe("searching the Fathers", () => {
  it("shows what Search is for before the first search", async () => {
    const { screen, heading, results } = await openSearch();

    await expect.element(heading).toBeVisible();
    await expect.element(screen.getByText(idleText)).toBeVisible();
    await expect.element(results).not.toBeInTheDocument();
  });

  it("searches, showing Searching… until the Passages come", async () => {
    const search = createInMemorySearch();
    const { screen, searchFor, status, results, passage } = await openSearch({
      search,
    });
    search.hold();

    await searchFor("prayer");

    await expect.element(status).toHaveTextContent("Searching…");
    await expect.element(screen.getByText(idleText)).not.toBeInTheDocument();

    search.release();

    await expect
      .element(screen.getByText("Showing 5 of 5 passages"))
      .toBeVisible();
    await expect
      .element(results.getByRole("listitem"))
      .toHaveLength(matches.prayer);
    await expect
      .element(passage("The wall of faith"))
      .toHaveAccessibleDescription(tertullianOnPrayer);
    expect(search.requests).toEqual([
      {
        query: "prayer",
        filters: { type: null, author: null, era: null, tradition: null },
      },
    ]);
  });

  it("says when nothing matches", async () => {
    const { screen, searchFor } = await openSearch();

    await searchFor("zzzz");

    await expect
      .element(screen.getByText("No passages match “zzzz”."))
      .toBeVisible();
  });

  it("narrows the Passages to one author, and widens them again", async () => {
    const { screen, searchFor, results } = await openSearch();
    await searchFor("god");
    await expect
      .element(screen.getByText("Showing 10 of 16 passages"))
      .toBeVisible();

    await screen
      .getByRole("combobox", { name: "Author" })
      .selectOptions("Augustine of Hippo");

    await expect
      .element(screen.getByText("Showing 3 of 3 passages"))
      .toBeVisible();
    const items = results.getByRole("listitem").elements();
    expect(items).toHaveLength(augustineOnGod);
    for (const item of items) {
      expect(item.textContent).toContain("Augustine of Hippo · ");
    }

    await screen
      .getByRole("combobox", { name: "Author" })
      .selectOptions("Any author");

    await expect
      .element(screen.getByText("Showing 10 of 16 passages"))
      .toBeVisible();
  });

  it("clears the Filters for a new query", async () => {
    const { screen, searchFor, search } = await openSearch();
    await searchFor("god");
    await screen
      .getByRole("combobox", { name: "Author" })
      .selectOptions("Augustine of Hippo");
    await expect
      .element(screen.getByText("Showing 3 of 3 passages"))
      .toBeVisible();

    await searchFor("prayer");

    await expect
      .element(screen.getByText("Showing 5 of 5 passages"))
      .toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: "Author" }))
      .toHaveDisplayValue("Any author");
    expect(search.requests.at(-1)).toEqual({
      query: "prayer",
      filters: { type: null, author: null, era: null, tradition: null },
    });
  });

  it("loads more Passages until there are no more", async () => {
    const { screen, searchFor, results } = await openSearch();
    await searchFor("god");
    await expect
      .element(screen.getByText("Showing 10 of 16 passages"))
      .toBeVisible();

    await screen.getByRole("button", { name: "Load more" }).click();

    await expect
      .element(screen.getByText("Showing 16 of 16 passages"))
      .toBeVisible();
    expect(results.getByRole("listitem").elements()).toHaveLength(matches.god);
    // The first page stays, with the next appended after it.
    await expect
      .element(results.getByRole("listitem").first().getByRole("button"))
      .toHaveAccessibleName("Love unites us to God");
    await expect
      .element(results.getByRole("listitem").last().getByRole("button"))
      .toHaveAccessibleName("Human pride and the grace of God");
    await expect
      .element(screen.getByRole("button", { name: "Load more" }))
      .not.toBeInTheDocument();
  });

  it("keeps the query and results after the User leaves and comes back", async () => {
    const { screen, heading, searchFor, box, goTo } = await openSearch();
    await searchFor("prayer");
    await expect
      .element(screen.getByText("Showing 5 of 5 passages"))
      .toBeVisible();

    goTo("/notes");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    goTo("/search");

    await expect.element(heading).toBeVisible();
    await expect.element(box).toHaveValue("prayer");
    await expect
      .element(screen.getByText("Showing 5 of 5 passages"))
      .toBeVisible();
    await expect.element(screen.getByText(idleText)).not.toBeInTheDocument();
  });
});
