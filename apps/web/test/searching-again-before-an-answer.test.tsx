import { createInMemorySearch } from "@nanite/adapters";
import { describe, expect, it } from "vitest";
import { openSearch, signalKeepingSearch } from "./searchFakes";

describe("searching again before an answer", () => {
  it("drops the older search when the User searches again before it answers", async () => {
    const inner = createInMemorySearch({ holding: true });
    const { search, aborted } = signalKeepingSearch(inner);
    const { screen, searchFor, status, passage } = await openSearch({
      search,
    });

    await searchFor("prayer");
    await expect.element(status).toHaveTextContent("Searching…");
    await searchFor("grace");

    // The first was dropped when the second started, before any answer.
    await expect.poll(aborted).toEqual([true, false]);
    await expect.element(status).toHaveTextContent("Searching…");

    inner.release();

    await expect
      .element(screen.getByText("Showing 2 of 2 passages"))
      .toBeVisible();
    await expect.element(passage("Cells in the mountains")).toBeVisible();
    await expect.element(passage("The wall of faith")).not.toBeInTheDocument();
    expect(search.requests.map((request) => request.query)).toEqual([
      "prayer",
      "grace",
    ]);
  });

  it("drops a Load more still in flight when the User searches again", async () => {
    const inner = createInMemorySearch();
    const { search, aborted } = signalKeepingSearch(inner);
    const { screen, searchFor } = await openSearch({ search });
    await searchFor("god");
    await expect
      .element(screen.getByText("Showing 10 of 16 passages"))
      .toBeVisible();
    inner.hold();
    await screen.getByRole("button", { name: "Load more" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Loading more…" }))
      .toBeDisabled();

    await searchFor("prayer");

    await expect.poll(aborted).toEqual([false, true, false]);
    inner.release();
    await expect
      .element(screen.getByText("Showing 5 of 5 passages"))
      .toBeVisible();
  });

  it("drops a Passage still opening when the User closes it", async () => {
    const inner = createInMemorySearch();
    const { search, passagesAborted } = signalKeepingSearch(inner);
    const { screen, searchFor, results, passage } = await openSearch({
      search,
    });
    await searchFor("grace");
    await expect.element(passage("Cells in the mountains")).toBeVisible();
    inner.hold();

    await passage("Cells in the mountains").click();
    const panel = screen.getByRole("region", { name: "Passage" });
    await expect.element(panel.getByText("Opening passage…")).toBeVisible();
    await panel.getByRole("button", { name: "Close passage" }).click();

    await expect.element(panel).not.toBeInTheDocument();
    await expect.element(results).toBeVisible();
    expect(passagesAborted()).toEqual([true]);
  });

  it("drops a search still in flight when the app closes", async () => {
    const inner = createInMemorySearch({ holding: true });
    const { search, aborted } = signalKeepingSearch(inner);
    const { screen, searchFor, status } = await openSearch({ search });
    await searchFor("prayer");
    await expect.element(status).toHaveTextContent("Searching…");
    expect(aborted()).toEqual([false]);

    await screen.unmount();

    expect(aborted()).toEqual([true]);
  });
});
