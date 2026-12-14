import { createScriptedAssistant } from "@nanite/adapters";
import { replyFailedMessage } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import {
  gatedAssistant,
  pastStopGuardMs,
  recordingAssistant,
  startGatedAssistant,
  wait,
} from "./assistantFakes";
import { defaultReplyText, renderApp } from "./renderApp";

/** The streaming cursor at the end of a Reply's text. */
const cursor = "▍";

// Parts of a Reply's text content, which also holds its author and outcome.
const thinkingItOver = /Thinking it over/u;
const letMe = /Let me/u;
const lastParagraph = /Paragraph 40\./u;

async function openAssistant(options: Parameters<typeof renderApp>[0] = {}) {
  const app = await renderApp({ path: "/assistant", ...options });
  const { screen } = app;
  const log = screen.getByRole("log", { name: "Conversation" });
  return {
    ...app,
    log,
    message: screen.getByRole("textbox", { name: "Message" }),
    sendButton: screen.getByRole("button", { name: "Send" }),
    stopButton: screen.getByRole("button", { name: "Stop" }),
    status: screen.getByRole("status"),
    fromUser: log.getByRole("article", { name: "User" }),
    fromAssistant: log.getByRole("article", { name: "Assistant" }),
  };
}

describe("talking to the Assistant", () => {
  it("sends a Message with Enter, and sees the Reply stream in and finish", async () => {
    const { assistant, release } = gatedAssistant("It is", " **4**.");
    const { screen, message, status, stopButton, sendButton, ...chat } =
      await openAssistant({ assistant });
    await expect
      .element(screen.getByText("Ask the Assistant anything."))
      .toBeVisible();

    await message.fill("What is **2 + 2**?");
    await userEvent.keyboard("{Enter}");

    await expect.element(chat.fromUser).toMatchTextContent("What is 2 + 2?");
    await expect.element(chat.fromAssistant).toMatchTextContent("It is");
    // Its first text started the Reply, so it is Streaming, not Waiting.
    await expect.element(status).toHaveTextContent("Assistant is replying…");
    await expect.element(stopButton).toBeVisible();
    await expect.element(message).toHaveValue("");

    release();

    await expect.element(chat.fromAssistant).toMatchTextContent("It is 4.");
    await expect.element(status).toHaveTextContent("");
    await expect.element(sendButton).toBeVisible();
    await expect
      .element(screen.getByText("Ask the Assistant anything."))
      .not.toBeInTheDocument();
  });

  it("sees the Assistant being dialed until it starts, then the Reply stream in", async () => {
    const { assistant, start, say, finish } = startGatedAssistant(
      "Chevron seven",
      " locked.",
    );
    const { message, sendButton, stopButton, status, fromAssistant } =
      await openAssistant({ assistant });

    await message.fill("Dial Abydos");
    await sendButton.click();

    await expect.element(status).toHaveTextContent("Dialing the Assistant…");
    // The whole text is its author's name: it has said nothing yet.
    await expect.element(fromAssistant).toHaveTextContent("Assistant");
    await expect
      .element(fromAssistant.getByText(cursor))
      .not.toBeInTheDocument();
    await expect.element(stopButton).toBeVisible();

    start();

    // Started but silent: Streaming, with only the cursor after its name.
    await expect.element(status).toHaveTextContent("Assistant is replying…");
    await expect.element(fromAssistant).toHaveTextContent(`Assistant${cursor}`);

    say();

    await expect.element(fromAssistant).toMatchTextContent("Chevron seven");
    await expect.element(status).toHaveTextContent("Assistant is replying…");
    await expect.element(fromAssistant.getByText(cursor)).toBeVisible();

    finish();

    await expect
      .element(fromAssistant)
      .toMatchTextContent("Chevron seven locked.");
    await expect.element(status).toHaveTextContent("");
    await expect.element(sendButton).toBeVisible();
  });

  it("Stops a Reply while it waits for the Assistant, leaving it with no text", async () => {
    const assistant = createScriptedAssistant(() => [{ hang: true }]);
    const { message, sendButton, stopButton, status, fromAssistant } =
      await openAssistant({ assistant });

    await message.fill("Are you there?");
    await sendButton.click();
    await expect.element(status).toHaveTextContent("Dialing the Assistant…");
    await wait(pastStopGuardMs);
    await stopButton.click();

    await expect.element(fromAssistant.getByText("Stopped")).toBeVisible();
    // The whole text is its author's name and outcome: it said nothing.
    await expect.element(fromAssistant).toHaveTextContent("AssistantStopped");
    await expect.element(status).toHaveTextContent("");
    await expect.element(sendButton).toBeVisible();
  });

  it("Stops a Reply part way, keeping what it said", async () => {
    const assistant = createScriptedAssistant(() => [
      { say: "Thinking it over" },
      { hang: true },
    ]);
    const { message, sendButton, stopButton, status, fromAssistant } =
      await openAssistant({ assistant });

    await message.fill("Take your time");
    await sendButton.click();
    await expect.element(fromAssistant).toMatchTextContent("Thinking it over");
    await wait(pastStopGuardMs);
    await stopButton.click();

    await expect.element(fromAssistant.getByText("Stopped")).toBeVisible();
    await expect.element(fromAssistant).toMatchTextContent(thinkingItOver);
    await expect.element(status).toHaveTextContent("");
    await expect.element(sendButton).toBeVisible();
  });

  it("says when a Reply fails, and lets the User send again", async () => {
    let replies = 0;
    const assistant = createScriptedAssistant(() => {
      replies += 1;
      return replies === 1
        ? [{ say: "Let me" }, { fail: "socket closed" }]
        : [{ say: "All good now." }];
    });
    const { screen, message, sendButton, fromAssistant } = await openAssistant({
      assistant,
    });

    await message.fill("First try");
    await sendButton.click();

    const failed = fromAssistant.first();
    await expect
      .element(failed.getByRole("alert"))
      .toHaveTextContent(replyFailedMessage);
    await expect.element(failed).toMatchTextContent(letMe);
    await expect
      .element(screen.getByText("socket closed"))
      .not.toBeInTheDocument();

    await message.fill("Second try");
    await sendButton.click();

    await expect
      .element(fromAssistant.nth(1))
      .toMatchTextContent("All good now.");
    await expect.element(sendButton).toBeVisible();
    expect(screen.getByRole("alert").elements()).toHaveLength(1);
  });

  it("asks the Assistant with a Reply request: the new Message and the one before it", async () => {
    const recording = recordingAssistant(
      createScriptedAssistant(() => [{ say: defaultReplyText }]),
    );
    const { message, sendButton, fromAssistant } = await openAssistant({
      assistant: recording.assistant,
    });

    await message.fill("First");
    await sendButton.click();
    await expect.element(fromAssistant).toMatchTextContent(defaultReplyText);
    await message.fill("Second");
    await sendButton.click();
    await expect
      .element(fromAssistant.nth(1))
      .toMatchTextContent(defaultReplyText);

    const said = (text: string) => ({ parts: [{ kind: "text", text }] });
    const [first, second] = recording.received;
    expect(recording.received).toHaveLength(2);
    expect(first).toMatchObject({
      message: { role: "user", ...said("First") },
      previous: undefined,
    });
    expect(second).toMatchObject({
      message: { role: "user", ...said("Second") },
      previous: {
        id: first?.replyId,
        role: "assistant",
        ...said(defaultReplyText),
        outcome: { state: "finished" },
      },
    });
    expect(second?.conversationId).toBe(first?.conversationId);
  });

  it("keeps the User's text in the Composer when the Message cannot be sent", async () => {
    const recording = recordingAssistant(
      createScriptedAssistant(() => [{ say: defaultReplyText }]),
    );
    const { screen, message, sendButton, log } = await openAssistant({
      assistant: recording.assistant,
      ids: {
        next: () => {
          throw new Error("No IDs left");
        },
      },
    });

    await message.fill("Keep me");
    await sendButton.click();

    await expect.element(message).toHaveValue("Keep me");
    await expect.element(sendButton).toBeVisible();
    await expect.element(log.getByRole("article")).not.toBeInTheDocument();
    await expect
      .element(screen.getByText("Ask the Assistant anything."))
      .toBeVisible();
    expect(recording.received).toHaveLength(0);
  });

  it("keeps the Composer in view and follows the Reply when the Conversation outgrows the window", async () => {
    const paragraphs = Array.from(
      { length: 40 },
      (_, index) => `Paragraph ${index + 1}.`,
    );
    const assistant = createScriptedAssistant(() => [
      { say: paragraphs.join("\n\n") },
    ]);
    const { screen, message, sendButton, fromAssistant } = await openAssistant({
      assistant,
    });

    await message.fill("Tell me a long story");
    await sendButton.click();

    await expect.element(fromAssistant).toMatchTextContent(lastParagraph);
    await expect.element(screen.getByText("Paragraph 40.")).toBeInViewport();
    await expect.element(message).toBeInViewport();
    await expect.element(sendButton).toBeInViewport();
    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Assistant" }))
      .toBeInViewport();
  });
});
