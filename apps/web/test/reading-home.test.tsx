import {
  createFeaturedPassages,
  createInMemoryIdentity,
  fathersCorpus,
} from "@nanite/adapters";
import type { FeaturedPassages, Passage } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { homeHeading, renderApp } from "./renderApp";
import { detailsOf } from "./workspaceFakes";

/** Just under 1: `createFeaturedPassages` then picks its last Passage. */
const lastSlot = 0.999;
/** What Home's `<h1>` said before it had content: it must be gone. */
const oldHomeHeading = "Home";
const tertullian = /Tertullian, Apology/u;
const jerome = /Jerome, Life of Paul the First Hermit/u;

/** A featured passage source that picks the next corpus Passage every call. */
function changingEveryPick(): FeaturedPassages {
  let picks = 0;
  return {
    pick: () => {
      const passage = fathersCorpus[picks % fathersCorpus.length] as Passage;
      picks += 1;
      return passage;
    },
  };
}

describe("reading Home", () => {
  it("opens with the headline", async () => {
    const { screen } = await renderApp({ path: "/" });

    await expect
      .element(screen.getByRole("heading", { level: 1, name: homeHeading }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: oldHomeHeading }))
      .not.toBeInTheDocument();
  });

  it("shows the featured passage, with who wrote it and where", async () => {
    const { screen } = await renderApp({ path: "/" });
    const figure = screen
      .getByRole("main")
      .getByRole("figure", { name: tertullian });

    await expect
      .element(figure)
      .toMatchTextContent("the blood of Christians is seed.");
    await expect
      .element(figure)
      .toMatchTextContent("ANF vol. 3, Tertullian, Apology, ch. 50");
  });

  it("shows whichever passage was picked", async () => {
    const { screen } = await renderApp({
      path: "/",
      featured: createFeaturedPassages({ random: () => lastSlot }),
    });

    await expect
      .element(
        screen.getByRole("main").getByRole("figure", {
          name: jerome,
        }),
      )
      .toBeVisible();
  });

  it("keeps the same passage while the User moves between pages", async () => {
    const { screen } = await renderApp({
      path: "/",
      featured: changingEveryPick(),
    });
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const figure = screen.getByRole("main").getByRole("figure");
    await expect.element(figure).toBeVisible();
    // The figure's whole text holds its name (the caption) and the quotation.
    const before = figure.element().textContent;
    expect(before).toContain(", ");

    await nav.getByRole("link", { name: "About" }).click();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "About" }))
      .toBeVisible();
    await nav.getByRole("link", { name: "Home" }).click();

    await expect
      .element(screen.getByRole("heading", { level: 1, name: homeHeading }))
      .toBeVisible();
    expect(figure.element().textContent).toBe(before);
  });

  it.each(["Search the Fathers", "Ask the Assistant", "Keep notes"])(
    "shows the section %s",
    async (name) => {
      const { screen } = await renderApp({ path: "/" });

      await expect
        .element(
          screen.getByRole("main").getByRole("heading", { level: 2, name }),
        )
        .toBeVisible();
    },
  );

  it("ends with a link to About", async () => {
    const { screen } = await renderApp({ path: "/" });

    await expect
      .element(
        screen.getByRole("main").getByRole("link", { name: "About nanite" }),
      )
      .toHaveAttribute("href", "/about");
  });

  it("draws the Search the Assistant opened as the Transcript's card", async () => {
    const { screen } = await renderApp({ path: "/" });

    // The previews are pictures, hidden from assistive tech.
    const hidden = { includeHidden: true } as const;
    const card = screen
      .getByRole("main")
      .getByRole("group", { name: "Opened Search", exact: true, ...hidden });
    await expect.element(card).toBeVisible();
    await expect
      .element(
        card.getByRole("group", {
          name: "Christian Classics Ethereal Library",
          ...hidden,
        }),
      )
      .toBeVisible();
    expect(detailsOf(card)).toStrictEqual([
      ["Query", "“restless heart”"],
      ["Author", "Augustine"],
    ]);
  });

  it("offers nothing to act on in the previews", async () => {
    const { screen } = await renderApp({
      path: "/",
      identity: createInMemoryIdentity(),
    });
    const main = screen.getByRole("main");
    const signIn = main.getByRole("button", {
      name: "Sign in to start reading",
    });
    const about = main.getByRole("link", { name: "About nanite" });
    // The Session starts at checking; the button shows once it is signed out.
    await expect.element(signIn).toBeVisible();

    expect(main.getByRole("button").elements()).toHaveLength(1);
    expect(main.getByRole("link").elements()).toEqual([about.element()]);
    expect(main.getByRole("textbox").elements()).toHaveLength(0);

    (signIn.element() as HTMLElement).focus();
    await userEvent.keyboard("{Tab}");
    await expect.element(about).toHaveFocus();
  });
});
