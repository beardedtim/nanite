import { describe, expect, it } from "vitest";
import { chatReducer, conversationIn, initialChatState } from "./chatReducer";
import type { AssistantMessage, FeatureCallPart } from "./conversation";
import type { ChatEvent } from "./events";
import {
  aReply,
  conversationId,
  inReply as ids,
  question,
  stateWith,
} from "./testChat";

const call: FeatureCallPart = {
  kind: "featureCall",
  name: "search:start",
  args: { query: "grace" },
};

function called(index: number, overrides: Partial<ChatEvent> = {}): ChatEvent {
  return {
    type: "featureCalled",
    ...ids,
    index,
    name: call.name,
    args: call.args,
    ...overrides,
  } as ChatEvent;
}

function holding(reply: Partial<AssistantMessage>) {
  return stateWith({ messages: [question, aReply(reply)] });
}

function replyIn(state: ReturnType<typeof stateWith>) {
  return conversationIn(state, conversationId).messages[1];
}

describe("chatReducer: featureCalled", () => {
  it("adds the Feature Call Part at the next index", () => {
    const state = chatReducer(holding({}), called(1));

    expect(replyIn(state)).toStrictEqual(
      aReply({ parts: [{ kind: "text", text: "A framework" }, call] }),
    );
  });

  it("makes a Waiting Reply Streaming", () => {
    const before = holding({
      parts: [],
      outcome: { state: "replying", phase: "waiting" },
    });

    expect(replyIn(chatReducer(before, called(0)))).toStrictEqual(
      aReply({
        parts: [call],
        outcome: { state: "replying", phase: "streaming" },
      }),
    );
  });

  it.each([0, 2])(
    "ignores a Feature Call at index %i, not the next",
    (index) => {
      const before = holding({});

      expect(chatReducer(before, called(index))).toBe(before);
    },
  );

  it.each<AssistantMessage["outcome"]>([
    { state: "finished" },
    { state: "stopped" },
    { state: "failed", error: "Could not finish." },
  ])("ignores a Feature Call for a Reply that has ended: $state", (outcome) => {
    const before = holding({ outcome });

    expect(chatReducer(before, called(1))).toBe(before);
  });

  it("ignores a Feature Call for a Conversation it does not hold", () => {
    const before = stateWith();

    expect(chatReducer(before, called(1, { conversationId: "nope" }))).toBe(
      before,
    );
    expect(
      chatReducer(initialChatState, called(0, { conversationId: "nope" })),
    ).toBe(initialChatState);
  });

  it("ignores a Feature Call for a Message it does not hold", () => {
    const before = stateWith();

    expect(chatReducer(before, called(1, { messageId: "nope" }))).toBe(before);
  });
});
