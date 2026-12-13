import { createInMemorySearch } from "@nanite/adapters";
import {
  moreFailedMessage,
  passageFailedMessage,
  searchFailedMessage,
} from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { openSearch } from "./searchFakes";

describe("recovering from Search failures", () => {
  it("says it could not search, and tries again", async () => {
    const search = createInMemorySearch({ failing: "unavailable" });
    const { screen, searchFor } = await openSearch({ search });

    await searchFor("prayer");

    const alert = screen.getByRole("alert");
    await expect.element(alert.getByText(searchFailedMessage)).toBeVisible();

    search.succeed();
    await alert.getByRole("button", { name: "Try again" }).click();

    await expect
      .element(screen.getByText("Showing 5 of 5 passages"))
      .toBeVisible();
    await expect.element(alert).not.toBeInTheDocument();
    expect(search.requests.map((request) => request.query)).toEqual([
      "prayer",
      "prayer",
    ]);
  });

  it("says it could not load more, and tries again", async () => {
    const search = createInMemorySearch();
    const { screen, searchFor } = await openSearch({ search });
    await searchFor("god");
    await expect
      .element(screen.getByText("Showing 10 of 16 passages"))
      .toBeVisible();
    search.fail("unavailable");

    await screen.getByRole("button", { name: "Load more" }).click();

    const alert = screen.getByRole("alert");
    await expect.element(alert.getByText(moreFailedMessage)).toBeVisible();
    await expect
      .element(screen.getByText("Showing 10 of 16 passages"))
      .toBeVisible();

    search.succeed();
    await alert.getByRole("button", { name: "Try again" }).click();

    await expect
      .element(screen.getByText("Showing 16 of 16 passages"))
      .toBeVisible();
    await expect.element(alert).not.toBeInTheDocument();
  });

  it("says it could not open a Passage, and tries again", async () => {
    const search = createInMemorySearch();
    const { screen, searchFor, passage } = await openSearch({ search });
    await searchFor("grace");
    await expect
      .element(screen.getByText("Showing 2 of 2 passages"))
      .toBeVisible();
    search.fail("unavailable");

    await passage("Cells in the mountains").click();

    const alert = screen.getByRole("alert");
    await expect.element(alert.getByText(passageFailedMessage)).toBeVisible();

    search.succeed();
    await alert.getByRole("button", { name: "Try again" }).click();

    await expect
      .element(screen.getByRole("region", { name: "Cells in the mountains" }))
      .toBeVisible();
    await expect.element(alert).not.toBeInTheDocument();
  });
});
