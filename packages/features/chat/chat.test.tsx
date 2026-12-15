import { UiProvider } from "@nanite/components";
import type { FeatureCallPart, LookupPassage } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Chat } from "./Chat";
import { ChatContext } from "./ChatContext";
import { type ChatCall, chatWith, fromAssistant, fromUser } from "./testChat";

// Following the newest content has its own file: chat-scrolling.

const question = fromUser("m1", "What is **2 + 2**?");

const notAvailableLine = /^AssistantSearching\.Not available here$/u;
const describedLine = /^AssistantSearching\.Opened SearchQuery“grace”$/u;
const citedLine = /and John\.$/u;

const searchGrace: FeatureCallPart = {
  kind: "featureCall",
  name: "search:start",
  args: { query: "grace" },
};

/** A finished Reply that says something, then makes `call`. */
const replyCalling = {
  ...fromAssistant("m2", "Searching."),
  parts: [{ kind: "text", text: "Searching." } as const, searchGrace],
};

async function renderChat(
  overrides: Parameters<typeof chatWith>[1] = {},
  accepts = true,
) {
  const calls: ChatCall[] = [];
  const screen = await render(chatWith(calls, overrides, accepts));
  return {
    calls,
    screen,
    log: screen.getByRole("log", { name: "Conversation" }),
    message: screen.getByRole("textbox", { name: "Message" }),
    sendButton: screen.getByRole("button", { name: "Send" }),
    stopButton: screen.getByRole("button", { name: "Stop" }),
  };
}

describe("Chat", () => {
  it("invites the User to ask when the Conversation is empty", async () => {
    const { screen, log, message } = await renderChat();

    await expect
      .element(screen.getByText("Ask the Assistant anything."))
      .toBeVisible();
    await expect.element(log.getByRole("article")).not.toBeInTheDocument();
    await expect.element(message).toBeEnabled();
  });

  it("shows the Messages, each labelled by its author", async () => {
    const { screen, log } = await renderChat({
      messages: [question, fromAssistant("m2", "It is **4**.")],
    });

    await expect
      .element(log.getByRole("article", { name: "User" }))
      .toMatchTextContent("What is 2 + 2?");
    await expect
      .element(log.getByRole("article", { name: "Assistant" }))
      .toMatchTextContent("It is 4.");
    await expect
      .element(screen.getByText("Ask the Assistant anything."))
      .not.toBeInTheDocument();
  });

  it("says a Feature Call its parent does not handle is Not available here", async () => {
    const { log } = await renderChat({
      messages: [question, replyCalling],
      describeFeatureCall: () => null,
    });

    await expect
      .element(log.getByRole("article", { name: "Assistant" }))
      .toMatchTextContent(notAvailableLine);
  });

  it("shows what its parent says a Feature Call did", async () => {
    const described: FeatureCallPart[] = [];
    const { log } = await renderChat({
      messages: [question, replyCalling],
      describeFeatureCall: (part) => {
        described.push(part);
        return {
          title: "Opened Search",
          details: [{ label: "Query", value: "“grace”" }],
          groups: [],
        };
      },
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    await expect
      .element(reply.getByRole("group", { name: "Opened Search" }))
      .toBeVisible();
    await expect.element(reply).toMatchTextContent(describedLine);
    expect(described).toContainEqual(searchGrace);
  });

  it("asks its parent to open a Passage a Citation names, and shows one it cannot resolve as text", async () => {
    const cited: LookupPassage = {
      collectionId: "ccel",
      id: "ff51d0b4-42a3-5686-b955-ea77a043e2a3",
      where: "Confessions › Book I › Chapter 1",
    };
    const { calls, log } = await renderChat({
      messages: [
        question,
        fromAssistant(
          "m2",
          `See [the Confessions](passage:${cited.id}) and [John](passage:4d61930e-18b5-5c19-9f8a-53f8d837810b).`,
        ),
      ],
      resolveCitation: (id) => (id === cited.id ? cited : undefined),
    });
    const reply = log.getByRole("article", { name: "Assistant" });

    await reply.getByRole("link", { name: "the Confessions" }).click();

    expect(calls).toStrictEqual([["openCitation", cited]]);
    expect(reply.getByRole("link").all()).toHaveLength(1);
    await expect.element(reply.getByText(citedLine)).toBeVisible();
  });

  it("shows that the Assistant is replying, and offers Stop instead of Send", async () => {
    const { screen, sendButton, stopButton } = await renderChat({
      messages: [
        question,
        fromAssistant("m2", "It is", { state: "replying", phase: "streaming" }),
      ],
      status: "replying",
    });

    await expect
      .element(screen.getByRole("status"))
      .toHaveTextContent("Assistant is replying…");
    await expect.element(stopButton).toBeVisible();
    await expect.element(sendButton).not.toBeInTheDocument();
  });

  it("says nothing about replying while idle", async () => {
    const { screen, sendButton } = await renderChat({ messages: [question] });

    await expect.element(screen.getByRole("status")).toHaveTextContent("");
    await expect.element(sendButton).toBeVisible();
  });

  it("marks a Stopped Reply, keeping its text", async () => {
    const { log } = await renderChat({
      messages: [question, fromAssistant("m2", "It is", { state: "stopped" })],
    });

    const reply = log.getByRole("article", { name: "Assistant" });
    await expect.element(reply).toMatchTextContent("It is");
    await expect.element(reply.getByText("Stopped")).toBeVisible();
  });

  it("shows a failed Reply's error as an alert", async () => {
    const { log } = await renderChat({
      messages: [
        question,
        fromAssistant("m2", "It is", {
          state: "failed",
          error: "The Assistant could not reply.",
        }),
      ],
    });

    await expect
      .element(
        log.getByRole("article", { name: "Assistant" }).getByRole("alert"),
      )
      .toHaveTextContent("The Assistant could not reply.");
  });

  it("can be read but not written to once archived", async () => {
    const { screen, log, message, sendButton } = await renderChat({
      messages: [question, fromAssistant("m2", "It is 4.")],
      lifecycle: "archived",
    });

    await expect
      .element(log.getByRole("article", { name: "Assistant" }))
      .toMatchTextContent("It is 4.");
    await expect.element(message).toBeDisabled();
    await expect.element(sendButton).toBeDisabled();
    await expect
      .element(
        screen.getByText(
          "This Conversation is archived, so nothing can be sent.",
        ),
      )
      .toBeVisible();
  });

  it("offers no Stop once archived, even if a Reply is still ending", async () => {
    const { message, sendButton, stopButton } = await renderChat({
      messages: [
        question,
        fromAssistant("m2", "It is", { state: "replying", phase: "streaming" }),
      ],
      status: "replying",
      lifecycle: "archived",
    });

    await expect.element(message).toBeDisabled();
    await expect.element(sendButton).toBeDisabled();
    await expect.element(stopButton).not.toBeInTheDocument();
  });

  it("does not invite questions in an empty archived Conversation", async () => {
    const { screen } = await renderChat({ lifecycle: "archived" });

    await expect
      .element(screen.getByText("This Conversation has no Messages."))
      .toBeVisible();
    await expect
      .element(screen.getByText("Ask the Assistant anything."))
      .not.toBeInTheDocument();
  });

  it("asks its parent to send exactly what the User typed", async () => {
    const { calls, message, sendButton } = await renderChat();

    await message.fill("  Hello, **Assistant**\n\n- one");
    await sendButton.click();

    expect(calls).toStrictEqual([["send", "  Hello, **Assistant**\n\n- one"]]);
    await expect.element(message).toHaveValue("");
  });

  it("keeps the User's text when its parent refuses the send", async () => {
    const { calls, message, sendButton } = await renderChat({}, false);

    await message.fill("Hello");
    await sendButton.click();

    expect(calls).toStrictEqual([["send", "Hello"]]);
    await expect.element(message).toHaveValue("Hello");
  });

  it("asks its parent to stop the Reply", async () => {
    const { calls, stopButton } = await renderChat({
      messages: [
        question,
        fromAssistant("m2", "It is", { state: "replying", phase: "streaming" }),
      ],
      status: "replying",
    });

    await stopButton.click();

    expect(calls).toStrictEqual([["stop"]]);
  });

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <Chat />
        </UiProvider>,
      ),
    ).rejects.toThrow("useChat must be used inside a <ChatContext> provider");
  });

  it("fails loudly without an actions provider", async () => {
    await expect(
      render(
        <UiProvider>
          <ChatContext
            value={{
              messages: [],
              status: "idle",
              lifecycle: "active",
              describeFeatureCall: () => null,
              resolveCitation: () => undefined,
            }}
          >
            <Chat />
          </ChatContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useChatActions must be used inside a <ChatActionsContext> provider",
    );
  });
});
