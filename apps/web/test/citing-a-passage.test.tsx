import { createInMemorySearch } from "@nanite/adapters";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  antonyTitle,
  citingAssistant,
  clementTitle,
  lookedInTheLibrary,
  madeUp,
  notListed,
} from "./citationFakes";
import {
  matches,
  resetViewport,
  setViewport,
  signalKeepingSearch,
  wideViewport,
} from "./searchFakes";
import { openAssistant, showingAll } from "./workspaceFakes";

/** The Citations in the scripted Reply that resolve: Antony, Clement, Ignatius. */
const citedLinks = 3;

async function openCiting(search = createInMemorySearch()) {
  const app = await openAssistant({ assistant: citingAssistant(), search });
  const { screen, workspace, replies } = app;
  return {
    ...app,
    /** A Citation in the latest Reply, by its link text. */
    citation: (name: string) =>
      replies.last().getByRole("link", { name, exact: true }),
    /** The open Passage in the Workspace, by its title. */
    passage: (title: string) => workspace.getByRole("region", { name: title }),
    /** Any Search box, in the Workspace or not. */
    anySearchBox: screen.getByRole("textbox", { name: "Search passages" }),
  };
}

describe("citing a Passage", () => {
  beforeEach(() => setViewport(wideViewport));
  afterEach(resetViewport);

  it("shows the cited Passage on its own when no Search is shown, and closing it closes the Workspace", async () => {
    const { workspace, message, send, citation, passage, anySearchBox } =
      await openCiting();
    await send("look up inheritance");
    await expect.element(workspace).not.toBeInTheDocument();

    await citation("Antony").click();

    await expect.element(passage(antonyTitle)).toBeVisible();
    await expect.element(passage(antonyTitle)).toHaveFocus();
    await expect
      .element(workspace.getByRole("heading", { level: 2, name: antonyTitle }))
      .toBeVisible();
    await expect.element(anySearchBox).not.toBeInTheDocument();

    await workspace.getByRole("button", { name: "Close passage" }).click();

    await expect.element(workspace).not.toBeInTheDocument();
    await expect.element(message).toHaveFocus();
  });

  it("opens the cited Passage in the Search a Launch showed, and closing it shows the results again", async () => {
    const { workspace, box, send, citation, passage } = await openCiting();
    await send("search for grace");
    await expect
      .element(workspace.getByText(showingAll(matches.grace)))
      .toBeVisible();
    await send("look up inheritance");

    await citation("Antony").click();

    await expect.element(passage(antonyTitle)).toBeVisible();
    await expect
      .element(workspace.getByRole("heading", { level: 2, name: "Search" }))
      .toBeVisible();
    await expect.element(box).toHaveValue("grace");

    await workspace.getByRole("button", { name: "Close passage" }).click();

    await expect.element(passage(antonyTitle)).not.toBeInTheDocument();
    await expect
      .element(workspace.getByText(showingAll(matches.grace)))
      .toBeVisible();
  });

  it("shows the cited Passage on its own once the User has closed the Search", async () => {
    const { workspace, send, citation, passage, anySearchBox } =
      await openCiting();
    await send("search for grace");
    await workspace.getByRole("button", { name: "Close Workspace" }).click();
    await send("look up inheritance");

    await citation("Antony").click();

    await expect.element(passage(antonyTitle)).toBeVisible();
    await expect.element(anySearchBox).not.toBeInTheDocument();
  });

  it("replaces a Passage shown on its own with the next one cited, and with a later Launch", async () => {
    const { workspace, box, send, citation, passage } = await openCiting();
    await send("look up inheritance");
    await citation("Antony").click();
    await expect.element(passage(antonyTitle)).toBeVisible();

    await citation("Clement").click();

    await expect.element(passage(clementTitle)).toBeVisible();
    await expect.element(passage(antonyTitle)).not.toBeInTheDocument();

    await send("search for prayer");

    await expect.element(box).toHaveValue("prayer");
    await expect
      .element(workspace.getByText(showingAll(matches.prayer)))
      .toBeVisible();
    await expect.element(passage(clementTitle)).not.toBeInTheDocument();
  });

  it("shows the same Passage on coming back to the Assistant from another Section", async () => {
    const keeping = signalKeepingSearch(createInMemorySearch());
    const { screen, send, citation, passage, goTo, search } = await openCiting(
      keeping.search,
    );
    await send("look up inheritance");
    await citation("Antony").click();
    await expect.element(passage(antonyTitle)).toBeVisible();

    goTo("/notes");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    goTo("/assistant");

    await expect.element(passage(antonyTitle)).toBeVisible();
    // Neither searched nor opened again.
    expect(search.requests).toStrictEqual([]);
    expect(keeping.passagesAborted()).toStrictEqual([false]);
  });

  it("drops the opening of a Passage shown on its own when a Launch or a Citation replaces it", async () => {
    const keeping = signalKeepingSearch(createInMemorySearch());
    const { box, send, citation, passage, search } = await openCiting(
      keeping.search,
    );
    await send("look up inheritance");

    search.hold();
    await citation("Antony").click();
    await citation("Clement").click();
    await send("search for prayer");
    search.release();

    await expect.element(box).toHaveValue("prayer");
    await expect.element(passage(clementTitle)).not.toBeInTheDocument();
    expect(keeping.passagesAborted()).toStrictEqual([true, true]);
  });

  it("shows a Citation no Lookup returned as plain text, and the Lookup in its group", async () => {
    const { replies, send, workspace } = await openCiting();
    await send("look up inheritance");

    const reply = replies.last();
    await expect
      .element(reply.getByRole("button", { name: lookedInTheLibrary }))
      .toBeVisible();
    await expect.element(reply.getByText(madeUp)).toBeVisible();
    await expect
      .element(reply.getByRole("link", { name: madeUp }))
      .not.toBeInTheDocument();
    await expect
      .element(reply.getByRole("button", { name: madeUp }))
      .not.toBeInTheDocument();
    // Nor one whose Collection the Manifest does not list: it could not open.
    await expect.element(reply.getByText(notListed)).toBeVisible();
    await expect
      .element(reply.getByRole("link", { name: notListed }))
      .not.toBeInTheDocument();
    // Antony, Clement and Ignatius only.
    expect(reply.getByRole("link").all()).toHaveLength(citedLinks);
    await expect.element(workspace).not.toBeInTheDocument();
  });

  it("leaves the Passage shown alone as it is when it is cited again", async () => {
    const keeping = signalKeepingSearch(createInMemorySearch());
    const { send, citation, passage } = await openCiting(keeping.search);
    await send("look up inheritance");
    await citation("Antony").click();
    await expect.element(passage(antonyTitle)).toHaveFocus();

    await citation("Antony").click();

    await expect.element(passage(antonyTitle)).toBeVisible();
    await expect.element(citation("Antony")).toHaveFocus();
    expect(keeping.passagesAborted()).toStrictEqual([false]);
  });
});
