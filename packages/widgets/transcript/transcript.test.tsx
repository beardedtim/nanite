import { UiProvider } from "@nanite/components";
import type {
  AssistantMessage,
  Message,
  Part,
  ReplyOutcome,
} from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Transcript } from "./Transcript";
import {
  type TranscriptContract,
  TranscriptContext,
} from "./TranscriptContext";

const createdAt = "2026-12-09T10:00:00.000Z";
const cursor = "▍";

function text(markdown: string): Part {
  return { kind: "text", text: markdown };
}

function fromUser(id: string, markdown: string): Message {
  return { id, role: "user", parts: [text(markdown)], createdAt };
}

function fromAssistant(
  id: string,
  parts: readonly Part[],
  outcome: ReplyOutcome = { state: "finished" },
): AssistantMessage {
  return { id, role: "assistant", parts, createdAt, outcome };
}

/** The Transcript with its parent faked one level up. */
function transcriptWith(contract: Partial<TranscriptContract>) {
  return (
    <UiProvider>
      <TranscriptContext value={{ messages: [], ...contract }}>
        <Transcript />
      </TranscriptContext>
    </UiProvider>
  );
}

async function renderTranscript(contract: Partial<TranscriptContract>) {
  const screen = await render(transcriptWith(contract));
  return { screen, log: screen.getByRole("log", { name: "Conversation" }) };
}

describe("Transcript", () => {
  it("shows each Message in order, labelled by its author", async () => {
    const { log } = await renderTranscript({
      messages: [
        fromUser("m1", "What is **2 + 2**?"),
        fromAssistant("m2", [text("# Four\n\nIt is 4.")]),
      ],
    });

    const messages = log.getByRole("article");
    await expect.element(messages.nth(1)).toBeVisible();
    await expect.element(messages.nth(0)).toHaveAccessibleName("User");
    await expect.element(messages.nth(1)).toHaveAccessibleName("Assistant");
    const question = log.getByRole("article", { name: "User" });
    await expect
      .element(question.getByRole("strong"))
      .toHaveTextContent("2 + 2");
    const answer = log.getByRole("article", { name: "Assistant" });
    await expect
      .element(answer.getByRole("heading", { name: "Four" }))
      .toBeVisible();
    await expect.element(answer.getByText("It is 4.")).toBeVisible();
  });

  it("shows a failed Reply's text and its error as an alert", async () => {
    const { log } = await renderTranscript({
      messages: [
        fromUser("m1", "Hello"),
        fromAssistant("m2", [text("Hi, I was about")], {
          state: "failed",
          error: "The Assistant could not reply.",
        }),
      ],
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    await expect.element(reply.getByText("Hi, I was about")).toBeVisible();
    await expect
      .element(reply.getByRole("alert"))
      .toHaveTextContent("The Assistant could not reply.");
  });

  it("shows a Stopped Reply's text, marked Stopped", async () => {
    const { log } = await renderTranscript({
      messages: [
        fromUser("m1", "Count to ten"),
        fromAssistant("m2", [text("One, two")], { state: "stopped" }),
      ],
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    await expect.element(reply.getByText("One, two")).toBeVisible();
    await expect
      .element(reply.getByText("Stopped", { exact: true }))
      .toBeVisible();
    await expect.element(reply.getByRole("alert")).not.toBeInTheDocument();
  });

  it("shows nothing extra for a finished Reply", async () => {
    const { log } = await renderTranscript({
      messages: [fromAssistant("m1", [text("Done.")])],
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    await expect.element(reply.getByText("Done.")).toBeVisible();
    expect(reply.element().textContent).toBe("AssistantDone.");
  });

  it("shows a cursor after the last text of a Reply in progress only", async () => {
    const { log } = await renderTranscript({
      messages: [
        fromAssistant("m1", [text("Earlier answer.")]),
        fromUser("m2", "And now?"),
        fromAssistant("m3", [text("First part."), text("Still typ")], {
          state: "replying",
          phase: "streaming",
        }),
      ],
    });

    const cursors = log.getByText(cursor);
    await expect.element(cursors).toBeVisible();
    expect(cursors.all()).toHaveLength(1);
    const reply = log.getByRole("article", { name: "Assistant" }).nth(1);
    // The cursor comes last, after the Reply's last text.
    expect(reply.element().textContent).toBe(
      `AssistantFirst part.Still typ${cursor}`,
    );
  });

  it("shows a cursor for a Streaming Reply that has said nothing yet", async () => {
    const { log } = await renderTranscript({
      messages: [
        fromUser("m1", "Hello"),
        fromAssistant("m2", [], { state: "replying", phase: "streaming" }),
      ],
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    await expect.element(reply.getByText(cursor)).toBeVisible();
  });

  it("shows no cursor for a Waiting Reply, which is still an empty busy Assistant Message", async () => {
    const { log } = await renderTranscript({
      messages: [
        fromUser("m1", "Hello"),
        fromAssistant("m2", [], { state: "replying", phase: "waiting" }),
      ],
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    await expect.element(reply).toHaveAttribute("aria-busy", "true");
    await expect.element(reply).toHaveAttribute("aria-live", "off");
    await expect.element(log.getByText(cursor)).not.toBeInTheDocument();
    expect(reply.element().textContent).toBe("Assistant");
  });

  it("keeps a Reply in progress out of the announcements until it settles", async () => {
    const messages = [
      fromUser("m1", "Hello"),
      fromAssistant("m2", [text("Hi th")], {
        state: "replying",
        phase: "streaming",
      }),
    ];
    const { screen, log } = await renderTranscript({
      messages,
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    await expect.element(reply).toHaveAttribute("aria-busy", "true");
    await expect.element(reply).toHaveAttribute("aria-live", "off");
    await expect
      .element(log.getByRole("article", { name: "User" }))
      .not.toHaveAttribute("aria-busy");
    const streaming = reply.element();

    await screen.rerender(
      transcriptWith({
        messages: [
          fromUser("m1", "Hello"),
          fromAssistant("m2", [text("Hi there.")]),
        ],
      }),
    );

    await expect.element(reply.getByText("Hi there.")).toBeVisible();
    await expect.element(reply).not.toHaveAttribute("aria-busy");
    await expect.element(reply).not.toHaveAttribute("aria-live");
    // The settled Reply is a new element, so the log announces it once as an
    // addition. Changing the old element's attributes would announce nothing.
    expect(streaming.isConnected).toBe(false);
  });

  it("says the Assistant is replying, outside the log, while it is", async () => {
    const { screen, log } = await renderTranscript({
      messages: [
        fromUser("m1", "Hello"),
        fromAssistant("m2", [], { state: "replying", phase: "streaming" }),
      ],
    });

    const status = screen.getByRole("status");
    await expect.element(status).toHaveTextContent("Assistant is replying…");
    await expect.element(log.getByRole("status")).not.toBeInTheDocument();

    await screen.rerender(
      transcriptWith({
        messages: [fromUser("m1", "Hello"), fromAssistant("m2", [text("Hi.")])],
      }),
    );

    await expect.element(status).toHaveTextContent("");
  });

  it("says it is dialing the Assistant while a Reply waits, then that it is replying", async () => {
    const { screen, log } = await renderTranscript({
      messages: [
        fromUser("m1", "Hello"),
        fromAssistant("m2", [], { state: "replying", phase: "waiting" }),
      ],
    });

    const status = screen.getByRole("status");
    await expect.element(status).toHaveTextContent("Dialing the Assistant…");
    await expect.element(log.getByRole("status")).not.toBeInTheDocument();

    await screen.rerender(
      transcriptWith({
        messages: [
          fromUser("m1", "Hello"),
          fromAssistant("m2", [], { state: "replying", phase: "streaming" }),
        ],
      }),
    );

    await expect.element(status).toHaveTextContent("Assistant is replying…");
    await expect
      .element(
        log.getByRole("article", { name: "Assistant" }).getByText(cursor),
      )
      .toBeVisible();
  });

  it("shows an empty log for a Conversation with no Messages", async () => {
    const { log } = await renderTranscript({});

    await expect.element(log).toBeInTheDocument();
    await expect.element(log.getByRole("article")).not.toBeInTheDocument();
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <Transcript />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useTranscript must be used inside a <TranscriptContext> provider",
    );
  });
});
