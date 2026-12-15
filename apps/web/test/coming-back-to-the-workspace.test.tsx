import {
  createInMemorySearch,
  createScriptedAssistant,
  searchOrEchoScript,
} from "@nanite/adapters";
import type { AssistantApi } from "@nanite/use-cases";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  everyInMemoryCollection,
  matches,
  resetViewport,
  setViewport,
  signalKeepingSearch,
  wideViewport,
} from "./searchFakes";
import {
  afterFrames,
  launchOnCue,
  openAssistant,
  showingAll,
} from "./workspaceFakes";

describe("closing and coming back to the Workspace", () => {
  beforeEach(() => setViewport(wideViewport));
  afterEach(resetViewport);

  it("stays closed after Close Workspace, away and back, until the next Launch", async () => {
    const assistant = createScriptedAssistant(searchOrEchoScript);
    const { screen, message, workspace, box, send, goTo, search } =
      await openAssistant({
        assistant,
      });

    await send("search for grace");
    await expect.element(workspace).toBeVisible();
    await workspace.getByRole("button", { name: "Close Workspace" }).click();
    await expect.element(workspace).not.toBeInTheDocument();
    await expect.element(message).toHaveFocus();

    goTo("/notes");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    goTo("/assistant");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Assistant" }))
      .toBeVisible();
    await expect.element(workspace).not.toBeInTheDocument();
    expect(search.requests).toHaveLength(1);

    await send("search for prayer");

    await expect.element(workspace).toBeVisible();
    await expect.element(box).toHaveValue("prayer");
    await expect
      .element(workspace.getByText(showingAll(matches.prayer)))
      .toBeVisible();
  });

  it("shows the same query and results after leaving and coming back, without searching again", async () => {
    const assistant = createScriptedAssistant(searchOrEchoScript);
    const { screen, workspace, box, send, goTo, search } = await openAssistant({
      assistant,
    });

    await send("search for grace");
    await expect
      .element(workspace.getByText(showingAll(matches.grace)))
      .toBeVisible();
    goTo("/notes");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    goTo("/assistant");

    await expect.element(box).toHaveValue("grace");
    await expect
      .element(workspace.getByText(showingAll(matches.grace)))
      .toBeVisible();
    expect(search.requests).toHaveLength(1);
  });

  it("takes up a Launch that arrived while the User was on another page", async () => {
    const { assistant, call, called } = launchOnCue("grace");
    const { screen, message, workspace, box, goTo, search } =
      await openAssistant({ assistant });

    await message.fill("Look up grace for me");
    await screen.getByRole("button", { name: "Send" }).click();
    goTo("/notes");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    call();
    await called;
    await afterFrames();
    // The Reply holds the call by now, and nothing on /notes carries it out.
    expect(search.requests).toHaveLength(0);
    goTo("/assistant");

    await expect.element(workspace).toBeVisible();
    await expect.element(box).toHaveValue("grace");
    await expect
      .element(workspace.getByText(showingAll(matches.grace)))
      .toBeVisible();
    expect(search.requests).toStrictEqual([
      { query: "grace", collections: everyInMemoryCollection },
    ]);
  });

  it("forgets the Search a Launch taken up on return replaces", async () => {
    const inner = createInMemorySearch();
    const { search, aborted } = signalKeepingSearch(inner);
    const later = launchOnCue("prayer");
    let replies = 0;
    const assistant: AssistantApi = {
      reply: (request, signal) => {
        replies += 1;
        return replies === 1
          ? createScriptedAssistant(() => [
              { call: { name: "search:start", args: { query: "grace" } } },
            ]).reply(request, signal)
          : later.assistant.reply(request, signal);
      },
    };
    const { screen, message, workspace, box, send, goTo } = await openAssistant(
      { assistant, search },
    );

    inner.hold();
    await send("Find grace");
    await expect.element(workspace.getByText("Searching…")).toBeVisible();
    await message.fill("Now prayer");
    await screen.getByRole("button", { name: "Send" }).click();
    goTo("/notes");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    later.call();
    await later.called;
    await afterFrames();
    goTo("/assistant");

    await expect.element(box).toHaveValue("prayer");
    // The replaced Search's request was dropped, so it can never answer.
    await expect.poll(aborted).toStrictEqual([true, false]);
    inner.release();
    await expect
      .element(workspace.getByText(showingAll(matches.prayer)))
      .toBeVisible();
    await expect
      .element(workspace.getByText(showingAll(matches.grace)))
      .not.toBeInTheDocument();
    expect(search.requests.map((request) => request.query)).toStrictEqual([
      "grace",
      "prayer",
    ]);
  });
});
