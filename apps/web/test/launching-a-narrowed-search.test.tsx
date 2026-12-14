import { createScriptedAssistant } from "@nanite/adapters";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  everyInMemoryCollection,
  resetViewport,
  setViewport,
  wideViewport,
} from "./searchFakes";
import { openAssistant, opened } from "./workspaceFakes";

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

  it("searches only the Collection the Launch names, with its Filter, and says so in the Transcript", async () => {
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
    await expect
      .element(
        replies.getByText(
          "Opened Search for “grace” in Desert Fathers · Author: John Cassian",
          { exact: true },
        ),
      )
      .toBeVisible();
  });

  it("names each Filter as its chip reads it, and each Collection, in the Transcript", async () => {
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

    await expect
      .element(
        replies.getByText(
          "Opened Search for “god” in Church Fathers · Year: 350–430 · Work: “Confessions”; Desert Fathers",
          { exact: true },
        ),
      )
      .toBeVisible();
  });

  it("says only the query for a Launch that names no Collections", async () => {
    const { replies, send, search, box } = await openAssistant({
      assistant: launching({ query: "grace" }),
    });

    await send("grace");

    await expect.element(box).toHaveValue("grace");
    await expect
      .element(replies.getByText(opened("grace"), { exact: true }))
      .toBeVisible();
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
    await expect
      .element(replies.getByText(opened("grace"), { exact: true }))
      .toBeVisible();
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
