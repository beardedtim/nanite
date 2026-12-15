import {
  createInMemorySearch,
  createScriptedAssistant,
  searchOrEchoScript,
} from "@nanite/adapters";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  everyInMemoryCollection,
  matches,
  resetViewport,
  setViewport,
  signalKeepingSearch,
  wideViewport,
} from "./searchFakes";
import {
  launchOnCue,
  notAvailable,
  openAssistant,
  opened,
  showingAll,
} from "./workspaceFakes";

const authorOfGrace = "John Cassian";

describe("launching Search from the Assistant", () => {
  beforeEach(() => setViewport(wideViewport));
  afterEach(resetViewport);

  it("opens the Workspace beside the Chat, searched for what the Assistant asked", async () => {
    const assistant = createScriptedAssistant(searchOrEchoScript);
    const { screen, log, workspace, box, replies, send, search } =
      await openAssistant({ assistant });
    await expect.element(workspace).not.toBeInTheDocument();

    await send("search for grace");

    await expect.element(replies).toMatchTextContent("Searching for “grace”.");
    await expect.element(replies).toMatchTextContent(opened("grace"));
    await expect.element(workspace).toBeVisible();
    await expect
      .element(workspace.getByRole("heading", { level: 2, name: "Search" }))
      .toBeVisible();
    await expect.element(box).toHaveValue("grace");
    await expect
      .element(workspace.getByText(showingAll(matches.grace)))
      .toBeVisible();
    expect(search.requests).toStrictEqual([
      { query: "grace", collections: everyInMemoryCollection },
    ]);
    // Beside: the Conversation ends before the Workspace starts.
    const chatBox = log.element().getBoundingClientRect();
    const workspaceBox = workspace.element().getBoundingClientRect();
    expect(chatBox.right).toBeLessThanOrEqual(workspaceBox.left);
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Assistant" }))
      .toBeVisible();
  });

  it("replaces the Search on a new Launch, with no Filters, and keeps the older Part", async () => {
    const assistant = createScriptedAssistant(searchOrEchoScript);
    const { workspace, box, replies, send, search } = await openAssistant({
      assistant,
    });
    await send("search for grace");
    await expect
      .element(workspace.getByText(showingAll(matches.grace)))
      .toBeVisible();
    await workspace.getByRole("button", { name: "Filters" }).click();
    // Both of grace's Passages are the Desert Fathers'. The value of an
    // in-memory author is their name.
    await page
      .getByRole("dialog", { name: "Filters" })
      .getByRole("region", { name: "Desert Fathers" })
      .getByRole("combobox", { name: "Author" })
      .selectOptions(authorOfGrace);
    await userEvent.keyboard("{Escape}");
    await expect
      .element(workspace.getByRole("button", { name: "Filters, 1 in force" }))
      .toBeVisible();
    await send("search for prayer");

    await expect.element(box).toHaveValue("prayer");
    await expect
      .element(workspace.getByText(showingAll(matches.prayer)))
      .toBeVisible();
    await expect
      .element(workspace.getByRole("button", { name: "Filters" }))
      .toBeVisible();
    await expect.element(replies.first()).toMatchTextContent(opened("grace"));
    await expect.element(replies.nth(1)).toMatchTextContent(opened("prayer"));
    expect(search.requests.at(-1)).toStrictEqual({
      query: "prayer",
      collections: everyInMemoryCollection,
    });
  });

  it("aborts the replaced Search's request, and shows only the new one's results", async () => {
    const inner = createInMemorySearch();
    const { search, aborted } = signalKeepingSearch(inner);
    const assistant = createScriptedAssistant(searchOrEchoScript);
    const { workspace, box, send } = await openAssistant({ assistant, search });

    inner.hold();
    await send("search for grace");
    await expect.element(workspace.getByText("Searching…")).toBeVisible();
    await send("search for prayer");
    await expect.poll(aborted).toStrictEqual([true, false]);
    inner.release();

    await expect
      .element(workspace.getByText(showingAll(matches.prayer)))
      .toBeVisible();
    await expect.element(box).toHaveValue("prayer");
  });

  it("says Not available here for calls it cannot carry out, and leaves the Workspace alone", async () => {
    let replies = 0;
    const assistant = createScriptedAssistant(() => {
      replies += 1;
      return replies === 1
        ? [{ call: { name: "search:start", args: { query: "grace" } } }]
        : [
            { say: "Let me try." },
            { call: { name: "notes:open" } },
            { call: { name: "search:start", args: { query: "" } } },
          ];
    });
    const { workspace, box, send, search, ...app } = await openAssistant({
      assistant,
    });

    await send("Find grace");
    await expect.element(box).toHaveValue("grace");
    await send("Now these");

    const second = app.replies.nth(1);
    await expect.element(second).toMatchTextContent("Let me try.");
    expect(second.getByText(notAvailable).elements()).toHaveLength(2);
    await expect.element(box).toHaveValue("grace");
    await expect
      .element(workspace.getByText(showingAll(matches.grace)))
      .toBeVisible();
    expect(search.requests).toHaveLength(1);
  });

  it("opens no Workspace for calls it cannot carry out", async () => {
    const assistant = createScriptedAssistant(() => [
      { call: { name: "notes:open" } },
      { call: { name: "search:start", args: { query: "  " } } },
    ]);
    const { workspace, replies, send, search } = await openAssistant({
      assistant,
    });

    await send("Open my notes");

    expect(replies.getByText(notAvailable).elements()).toHaveLength(2);
    await expect.element(workspace).not.toBeInTheDocument();
    expect(search.requests).toHaveLength(0);
  });

  it("keeps a half-written Message when the Workspace opens", async () => {
    const { assistant, call } = launchOnCue("grace");
    const { screen, message, workspace } = await openAssistant({ assistant });

    await message.fill("search for grace");
    await screen.getByRole("button", { name: "Send" }).click();
    await message.fill("and then");
    call();

    await expect.element(workspace).toBeVisible();
    await expect.element(message).toHaveValue("and then");
  });
});
