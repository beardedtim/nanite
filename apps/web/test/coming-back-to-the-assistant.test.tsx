import { createScriptedAssistant } from "@nanite/adapters";
import { describe, expect, it } from "vitest";
import { recordingAssistant } from "./assistantFakes";
import { defaultReplyText, renderApp } from "./renderApp";

async function openAssistant(options: Parameters<typeof renderApp>[0] = {}) {
  const app = await renderApp({ path: "/assistant", ...options });
  const log = app.screen.getByRole("log", { name: "Conversation" });
  return {
    ...app,
    message: app.screen.getByRole("textbox", { name: "Message" }),
    sendButton: app.screen.getByRole("button", { name: "Send" }),
    fromUser: log.getByRole("article", { name: "User" }),
    fromAssistant: log.getByRole("article", { name: "Assistant" }),
  };
}

/** An Assistant that replies at once, recording each Reply request. */
function recording() {
  return recordingAssistant(
    createScriptedAssistant(() => [{ say: defaultReplyText }]),
  );
}

describe("coming back to the Assistant", () => {
  it("keeps one Conversation across pages, with an ID drawn for this page load", async () => {
    const { assistant, received } = recording();
    const { screen, message, sendButton, fromUser, fromAssistant, goTo } =
      await openAssistant({ assistant });

    await message.fill("Before Notes");
    await sendButton.click();
    await expect.element(fromAssistant).toMatchTextContent(defaultReplyText);
    goTo("/notes");
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Notes" }))
      .toBeVisible();
    goTo("/assistant");

    await expect.element(fromUser).toMatchTextContent("Before Notes");
    await expect.element(fromAssistant).toMatchTextContent(defaultReplyText);
    await message.fill("After Notes");
    await sendButton.click();
    await expect
      .element(fromAssistant.nth(1))
      .toMatchTextContent(defaultReplyText);

    const [first, second] = received;
    expect(first?.conversationId).not.toBe("assistant");
    expect(first?.conversationId).toStrictEqual(expect.any(String));
    expect(second?.conversationId).toBe(first?.conversationId);
  });

  it("starts a new Conversation, with a new ID, when the page loads again", async () => {
    const { assistant, received } = recording();
    const firstLoad = await openAssistant({ assistant });
    await firstLoad.message.fill("On the first load");
    await firstLoad.sendButton.click();
    await expect
      .element(firstLoad.fromAssistant)
      .toMatchTextContent(defaultReplyText);
    await firstLoad.screen.unmount();

    // The same notes, so the IDs carry on, as random ones would differ.
    const secondLoad = await openAssistant({
      assistant,
      notes: firstLoad.notes,
    });
    await expect
      .element(secondLoad.screen.getByText("Ask the Assistant anything."))
      .toBeVisible();
    await secondLoad.message.fill("On the second load");
    await secondLoad.sendButton.click();
    await expect
      .element(secondLoad.fromAssistant)
      .toMatchTextContent(defaultReplyText);

    const [first, second] = received;
    expect(second?.previous).toBeUndefined();
    expect(second?.conversationId).not.toBe(first?.conversationId);
  });
});
