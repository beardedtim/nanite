import { describe, expect, it } from "vitest";
import { chatReducer, conversationIn } from "./chatReducer";
import type { AssistantMessage, LookupPart } from "./conversation";
import type { ChatEvent } from "./events";
import {
  aReply,
  conversationId,
  inReply as ids,
  question,
  stateWith,
} from "./testChat";

const lookup: LookupPart = {
  kind: "lookup",
  label: "Read Confessions › Book I › Chapter 1",
  ok: true,
  passages: [
    {
      collectionId: "writings",
      id: "0b6e2f1c-6f43-4a3c-9a55-1f1d2b0c9e01",
      where: "Confessions › Book I › Chapter 1",
    },
  ],
};

function lookedUp(
  index: number,
  overrides: Partial<ChatEvent> = {},
): ChatEvent {
  return {
    type: "lookedUp",
    ...ids,
    index,
    label: lookup.label,
    ok: lookup.ok,
    passages: lookup.passages,
    ...overrides,
  } as ChatEvent;
}

function holding(reply: Partial<AssistantMessage>) {
  return stateWith({ messages: [question, aReply(reply)] });
}

function replyIn(state: ReturnType<typeof stateWith>) {
  return conversationIn(state, conversationId).messages[1];
}

describe("chatReducer: lookedUp", () => {
  it("appends the Lookup Part at the next index", () => {
    const state = chatReducer(holding({}), lookedUp(1));

    expect(replyIn(state)).toStrictEqual(
      aReply({ parts: [{ kind: "text", text: "A framework" }, lookup] }),
    );
  });

  it("makes a Waiting Reply Streaming", () => {
    const before = holding({
      parts: [],
      outcome: { state: "replying", phase: "waiting" },
    });

    expect(replyIn(chatReducer(before, lookedUp(0)))).toStrictEqual(
      aReply({
        parts: [lookup],
        outcome: { state: "replying", phase: "streaming" },
      }),
    );
  });

  it.each([0, 2])("ignores a Lookup at index %i, not the next", (index) => {
    const before = holding({});

    expect(chatReducer(before, lookedUp(index))).toBe(before);
  });

  it("ignores a Lookup for a Reply that has ended", () => {
    const before = holding({ outcome: { state: "finished" } });

    expect(chatReducer(before, lookedUp(1))).toBe(before);
  });

  it("takes no text delta into a Lookup Part", () => {
    const before = chatReducer(holding({}), lookedUp(1));

    expect(
      chatReducer(before, {
        type: "textDelta",
        ...ids,
        index: 1,
        text: "more",
      }),
    ).toBe(before);
  });
});
