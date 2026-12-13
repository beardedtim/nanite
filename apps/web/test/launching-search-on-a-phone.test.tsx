import { createScriptedAssistant, searchOrEchoScript } from "@nanite/adapters";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import {
  matches,
  phoneViewport,
  resetViewport,
  setViewport,
  wideViewport,
} from "./searchFakes";
import { openAssistant, showingAll } from "./workspaceFakes";

async function openOnPhone() {
  const app = await openAssistant({
    assistant: createScriptedAssistant(searchOrEchoScript),
  });
  const tabs = app.screen.getByRole("tablist", { name: "Chat and Workspace" });
  return {
    ...app,
    tabs,
    chatTab: tabs.getByRole("tab", { name: "Chat" }),
    searchTab: tabs.getByRole("tab", { name: "Search" }),
  };
}

describe("launching Search from the Assistant on a phone", () => {
  beforeEach(() => setViewport(phoneViewport));
  afterEach(resetViewport);

  it("switches between the Chat and the Search with tabs, Search first", async () => {
    const { tabs, chatTab, searchTab, log, workspace, box, send } =
      await openOnPhone();
    await expect.element(tabs).not.toBeInTheDocument();

    await send("search for grace");

    await expect.element(searchTab).toHaveAttribute("aria-selected", "true");
    await expect.element(chatTab).toHaveAttribute("aria-selected", "false");
    await expect.element(workspace).toBeVisible();
    await expect.element(box).toHaveValue("grace");
    await expect
      .element(workspace.getByText(showingAll(matches.grace)))
      .toBeVisible();
    // Behind its tab, it is hidden from everyone, assistive tech included.
    await expect.element(log).not.toBeInTheDocument();

    await chatTab.click();

    await expect.element(chatTab).toHaveAttribute("aria-selected", "true");
    await expect.element(log).toBeVisible();
    await expect.element(workspace).not.toBeInTheDocument();
  });

  it("moves focus to the Search tab when a Launch hides the Message box it was in", async () => {
    const { searchTab, message, box } = await openOnPhone();

    await message.fill("search for grace");
    await expect.element(message).toHaveFocus();
    await userEvent.keyboard("{Enter}");

    await expect.element(box).toHaveValue("grace");
    await expect.element(searchTab).toHaveAttribute("aria-selected", "true");
    await expect.element(searchTab).toHaveFocus();
  });

  it("selects Search again on a new Launch, and on coming back to the page", async () => {
    const { chatTab, searchTab, log, workspace, box, send, goTo, screen } =
      await openOnPhone();

    await send("search for grace");
    await chatTab.click();
    await send("search for prayer");

    await expect.element(searchTab).toHaveAttribute("aria-selected", "true");
    await expect.element(box).toHaveValue("prayer");

    await chatTab.click();
    await expect.element(log).toBeVisible();
    goTo("/notes");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    goTo("/assistant");

    await expect.element(searchTab).toHaveAttribute("aria-selected", "true");
    await expect.element(workspace).toBeVisible();
  });

  it("moves between the tabs with the arrow keys", async () => {
    const { chatTab, searchTab, log, send } = await openOnPhone();
    await send("search for grace");

    await searchTab.click();
    await userEvent.keyboard("{ArrowLeft}");

    await expect.element(chatTab).toHaveAttribute("aria-selected", "true");
    await expect.element(chatTab).toHaveFocus();
    await expect.element(log).toBeVisible();

    await userEvent.keyboard("{End}");

    await expect.element(searchTab).toHaveAttribute("aria-selected", "true");
    await expect.element(searchTab).toHaveFocus();
  });

  it("shows no tabs once the window is wide enough for both", async () => {
    const { tabs, log, workspace, send } = await openOnPhone();
    await send("search for grace");
    await expect.element(tabs).toBeVisible();

    await setViewport(wideViewport);

    await expect.element(tabs).not.toBeInTheDocument();
    await expect.element(log).toBeVisible();
    await expect.element(workspace).toBeVisible();
  });
});
