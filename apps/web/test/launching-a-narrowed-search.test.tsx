import { createScriptedAssistant } from "@nanite/adapters";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  everyInMemoryCollection,
  resetViewport,
  setViewport,
  wideViewport,
} from "./searchFakes";
import { detailsOf, launchCards, openAssistant } from "./workspaceFakes";

/** The in-memory author of both of grace's Desert Fathers Passages: their value is their name. */
const cassian = { kind: "choice", value: "John Cassian" } as const;

/** An Assistant that answers every Message by calling `search:start` with `args`. */
function launching(args: Readonly<Record<string, unknown>>) {
  return createScriptedAssistant(() => [
    { call: { name: "search:start", args } },
  ]);
}

describe("launching a narrowed Search from the Assistant", () => {
  beforeEach(() => setViewport(wideViewport));
  afterEach(resetViewport);

  it("searches only the Collection the Launch names, with its Filter, and says so in the Transcript's card", async () => {
    const assistant = launching({
      query: "grace",
      collections: [{ collectionId: "desert", filters: { author: cassian } }],
    });
    const { workspace, box, replies, send, search } = await openAssistant({
      assistant,
    });

    await send("Cassian on grace");

    await expect.element(box).toHaveValue("grace");
    expect(search.requests).toStrictEqual([
      {
        query: "grace",
        collections: [{ collectionId: "desert", filters: { author: cassian } }],
      },
    ]);
    await expect
      .element(workspace.getByRole("button", { name: "Filters, 1 in force" }))
      .toBeVisible();
    const card = launchCards(replies);
    await expect.element(card).toBeVisible();
    await expect
      .element(card.getByRole("group", { name: "Desert Fathers" }))
      .toBeVisible();
    expect(detailsOf(card)).toStrictEqual([
      ["Query", "“grace”"],
      ["Author", "John Cassian"],
    ]);
  });

  it("names each Filter under its label, as its chip reads it, and each Collection, in the Transcript's card", async () => {
    const assistant = launching({
      query: "god",
      collections: [
        {
          collectionId: "fathers",
          filters: {
            year: { kind: "range", from: 350, to: 430 },
            work: { kind: "text", value: "Confessions" },
          },
        },
        { collectionId: "desert", filters: {} },
      ],
    });
    const { replies, send } = await openAssistant({ assistant });

    await send("Augustine on God");

    const card = launchCards(replies);
    await expect.element(card).toBeVisible();
    await expect
      .element(card.getByRole("group", { name: "Church Fathers" }))
      .toBeVisible();
    await expect
      .element(card.getByRole("group", { name: "Desert Fathers" }))
      .toBeVisible();
    expect(detailsOf(card)).toStrictEqual([
      ["Query", "“god”"],
      ["Year", "350–430"],
      ["Work", "“Confessions”"],
    ]);
  });

  it("says the query and Every Collection for a Launch that names no Collections", async () => {
    const { replies, send, search, box } = await openAssistant({
      assistant: launching({ query: "grace" }),
    });

    await send("grace");

    await expect.element(box).toHaveValue("grace");
    await expect.element(launchCards(replies)).toBeVisible();
    expect(detailsOf(launchCards(replies))).toStrictEqual([
      ["Query", "“grace”"],
      ["In", "Every Collection"],
    ]);
    expect(search.requests).toStrictEqual([
      { query: "grace", collections: everyInMemoryCollection },
    ]);
  });

  it("searches every Collection when the Launch names only Collections the Manifest lacks", async () => {
    const { replies, send, search, box } = await openAssistant({
      assistant: launching({
        query: "grace",
        collections: [
          { collectionId: "sefaria", filters: { author: cassian } },
        ],
      }),
    });

    await send("grace");

    await expect.element(box).toHaveValue("grace");
    expect(search.requests).toStrictEqual([
      { query: "grace", collections: everyInMemoryCollection },
    ]);
    await expect.element(launchCards(replies)).toBeVisible();
    expect(detailsOf(launchCards(replies))).toStrictEqual([
      ["Query", "“grace”"],
      ["In", "Every Collection"],
    ]);
  });

  it("does not send a Filter the Manifest does not declare for the Collection", async () => {
    const { send, search, box } = await openAssistant({
      assistant: launching({
        query: "grace",
        collections: [
          {
            collectionId: "desert",
            filters: {
              colour: { kind: "choice", value: "red" },
              // The Desert Fathers have no era Filter; the Church Fathers do.
              era: { kind: "choice", value: "Nicene" },
            },
          },
        ],
      }),
    });

    await send("grace");

    await expect.element(box).toHaveValue("grace");
    expect(search.requests).toStrictEqual([
      {
        query: "grace",
        collections: [{ collectionId: "desert", filters: {} }],
      },
    ]);
  });
});
