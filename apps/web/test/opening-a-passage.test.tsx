import { afterEach, describe, expect, it } from "vitest";
import {
  openSearch,
  phoneViewport,
  resetViewport,
  setViewport,
  wideViewport,
} from "./searchFakes";

const title = "Cells in the mountains";
const itsSource = /NPNF2 vol\. 4, Athanasius, Life of Antony/u;

afterEach(resetViewport);

describe("opening a Passage", () => {
  it("opens beside the results on a wide screen, and closes", async () => {
    await setViewport(wideViewport);
    const { screen, searchFor, results, passage } = await openSearch();
    await searchFor("grace");

    await passage(title).click();

    const panel = screen.getByRole("region", { name: title });
    await expect.element(panel).toBeVisible();
    await expect
      .element(panel.getByRole("heading", { level: 2, name: title }))
      .toBeVisible();
    await expect.element(panel.getByText(itsSource)).toBeVisible();
    await expect.element(results).toBeVisible();
    await expect
      .element(passage(title))
      .toHaveAttribute("aria-pressed", "true");

    await panel.getByRole("button", { name: "Close passage" }).click();

    await expect.element(panel).not.toBeInTheDocument();
    await expect.element(results).toBeVisible();
  });

  it("opens over the results on a phone, and returns to them", async () => {
    await setViewport(phoneViewport);
    const { screen, searchFor, results, passage } = await openSearch();
    await searchFor("grace");

    await passage(title).click();

    const panel = screen.getByRole("region", { name: title });
    await expect.element(panel).toBeVisible();
    await expect.element(panel.getByText(itsSource)).toBeVisible();
    await expect.element(results).not.toBeInTheDocument();

    await panel.getByRole("button", { name: "Close passage" }).click();

    await expect.element(panel).not.toBeInTheDocument();
    await expect.element(results).toBeVisible();
    await expect
      .element(screen.getByText("Showing 2 of 2 passages"))
      .toBeVisible();
  });

  it("closes a Passage covering the results when the User searches again", async () => {
    await setViewport(phoneViewport);
    const { screen, searchFor, passage } = await openSearch();
    await searchFor("grace");
    await passage(title).click();
    const panel = screen.getByRole("region", { name: title });
    await expect.element(panel).toBeVisible();

    await searchFor("prayer");

    await expect.element(panel).not.toBeInTheDocument();
    await expect
      .element(screen.getByText("Showing 5 of 5 passages"))
      .toBeVisible();
  });
});
