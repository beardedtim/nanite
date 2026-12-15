import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  antony,
  antonyTitle,
  citingAssistant,
  clement,
  clementTitle,
  ignatius,
  ignatiusTitle,
} from "./citationFakes";
import { phoneViewport, resetViewport, setViewport } from "./searchFakes";
import { openAssistant } from "./workspaceFakes";

async function openOnPhone() {
  const app = await openAssistant({ assistant: citingAssistant() });
  const { screen, workspace, replies } = app;
  const tabs = screen.getByRole("tablist", { name: "Chat and Workspace" });
  return {
    ...app,
    chatTab: tabs.getByRole("tab", { name: "Chat" }),
    /** The Workspace's tab, by what it says the Workspace shows. */
    workspaceTab: (name: string) =>
      tabs.getByRole("tab", { name, exact: true }),
    citation: (name: string) =>
      replies.last().getByRole("link", { name, exact: true }),
    passage: (title: string) => workspace.getByRole("region", { name: title }),
  };
}

describe("citing a Passage on a phone", () => {
  beforeEach(() => setViewport(phoneViewport));
  afterEach(resetViewport);

  it("selects the Workspace's tab, named for the Passage's place, when a Citation shows a Passage on its own", async () => {
    const { chatTab, workspaceTab, log, workspace, send, citation, passage } =
      await openOnPhone();
    await send("look up inheritance");

    await citation("Antony").click();

    await expect
      .element(workspaceTab(antony.where))
      .toHaveAttribute("aria-selected", "true");
    await expect.element(chatTab).toHaveAttribute("aria-selected", "false");
    await expect.element(passage(antonyTitle)).toBeVisible();
    await expect.element(log).not.toBeInTheDocument();

    await chatTab.click();
    await citation("Clement").click();

    await expect
      .element(workspaceTab(clement.where))
      .toHaveAttribute("aria-selected", "true");
    await expect.element(passage(clementTitle)).toBeVisible();

    await workspace.getByRole("button", { name: "Close passage" }).click();

    await expect.element(workspace).not.toBeInTheDocument();
    await expect.element(log).toBeVisible();
  });

  it("selects the Search tab when a Citation opens the Passage in a Launch's Search", async () => {
    const { chatTab, workspaceTab, box, send, citation, passage } =
      await openOnPhone();
    await send("search for grace");
    await expect.element(box).toHaveValue("grace");
    await chatTab.click();
    await send("look up inheritance");

    await citation("Antony").click();

    await expect
      .element(workspaceTab("Search"))
      .toHaveAttribute("aria-selected", "true");
    await expect.element(passage(antonyTitle)).toBeVisible();
  });

  it("keeps a long place's tab on the screen, cut short, with the whole place as its name", async () => {
    const { chatTab, workspaceTab, send, citation, passage } =
      await openOnPhone();
    await send("look up inheritance");
    // How wide the Chat tab is beside a short place.
    await citation("Antony").click();
    await expect
      .element(workspaceTab(antony.where))
      .toHaveAttribute("aria-selected", "true");
    const chatWidth = chatTab.element().getBoundingClientRect().width;
    await chatTab.click();

    await citation("Ignatius").click();

    const tab = workspaceTab(ignatius.where);
    await expect.element(tab).toHaveAttribute("aria-selected", "true");
    await expect.element(tab).toHaveAttribute("title", ignatius.where);
    await expect.element(passage(ignatiusTitle)).toBeVisible();
    const { scrollWidth, clientWidth } = document.documentElement;
    expect(scrollWidth).toBe(clientWidth);
    expect(tab.element().getBoundingClientRect().right).toBeLessThanOrEqual(
      clientWidth,
    );
    // Only the Workspace's tab is cut short: Chat keeps its width.
    expect(chatTab.element().getBoundingClientRect().width).toBe(chatWidth);
  });
});
