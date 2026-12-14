import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { fromAssistant, text, thought, transcriptWith } from "./testTranscript";
import type { TranscriptContract } from "./TranscriptContext";

const cursor = "▍";
const streaming = { state: "replying", phase: "streaming" } as const;

async function renderTranscript(contract: Partial<TranscriptContract>) {
  const screen = await render(transcriptWith(contract));
  const log = screen.getByRole("log", { name: "Conversation" });
  return { screen, reply: log.getByRole("article", { name: "Assistant" }) };
}

describe("Transcript: Thinking", () => {
  it("groups Thinking next to each other under one closed Thinking toggle, apart from the text", async () => {
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant("m1", [
          thought("Weigh the question."),
          thought("Then answer it."),
          text("Grace is a gift."),
        ]),
      ],
    });

    const toggles = reply.getByRole("button", { name: "Thinking" });
    await expect.element(toggles).toHaveAttribute("aria-expanded", "false");
    expect(toggles.all()).toHaveLength(1);
    await expect.element(reply.getByText("Grace is a gift.")).toBeVisible();
    await expect
      .element(reply.getByText("Weigh the question."))
      .not.toBeVisible();
  });

  it("opens the group to show all its Thinking, and closes it again", async () => {
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant("m1", [
          thought("Weigh the question."),
          thought("Then answer it."),
          text("Grace is a gift."),
        ]),
      ],
    });
    const toggle = reply.getByRole("button", { name: "Thinking" });

    await toggle.click();

    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    await expect.element(reply.getByText("Weigh the question.")).toBeVisible();
    await expect.element(reply.getByText("Then answer it.")).toBeVisible();

    await toggle.click();

    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    await expect.element(reply.getByText("Then answer it.")).not.toBeVisible();
  });

  it("keeps Thinking on either side of other Parts in groups of their own", async () => {
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant("m1", [
          thought("Look it up."),
          text("Searching."),
          thought("Now sum up."),
          text("Done."),
        ]),
      ],
    });

    expect(reply.getByRole("button", { name: "Thinking" }).all()).toHaveLength(
      2,
    );
  });

  it("shows Thinking open while the Assistant is still at it, with no cursor", async () => {
    const { reply } = await renderTranscript({
      messages: [fromAssistant("m1", [thought("Weighing it")], streaming)],
    });

    const toggle = reply.getByRole("button", { name: "Thinking…" });
    await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
    await expect.element(reply.getByText("Weighing it")).toBeVisible();
    await expect.element(reply.getByText(cursor)).not.toBeInTheDocument();
  });

  it("closes the Thinking once the Assistant moves on to text, which gets the cursor", async () => {
    const { reply } = await renderTranscript({
      messages: [
        fromAssistant("m1", [thought("Weighing it"), text("Grace")], streaming),
      ],
    });

    await expect
      .element(reply.getByRole("button", { name: "Thinking" }))
      .toHaveAttribute("aria-expanded", "false");
    await expect.element(reply.getByText(cursor)).toBeVisible();
  });

  it("can be closed by the User while the Assistant is still thinking", async () => {
    const { reply } = await renderTranscript({
      messages: [fromAssistant("m1", [thought("Weighing it")], streaming)],
    });
    const toggle = reply.getByRole("button", { name: "Thinking…" });

    await toggle.click();

    await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
    await expect.element(reply.getByText("Weighing it")).not.toBeVisible();
  });
});
