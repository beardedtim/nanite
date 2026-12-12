import { err, ok } from "@nanite/lib";
import { describe, expect, it } from "vitest";
import type { IdGenerator } from "../system/ports";
import {
  brokenClock,
  brokenIds,
  fixedClock,
  fixedNow,
  sequentialIds,
} from "../system/testPorts";
import { type Conversation, emptyConversation } from "./conversation";
import { prepareMessage } from "./prepareMessage";
import { conversationId, sentMessage } from "./testChat";

const ports = () => ({ clock: fixedClock(), ids: sequentialIds("m") });

/** An ID source that records how many IDs were drawn from it. */
function countingIds() {
  const record = { drawn: 0 };
  const ids: IdGenerator = {
    next: () => {
      record.drawn += 1;
      return `id-${record.drawn}`;
    },
  };
  return { ids, record };
}

function conversationWith(overrides: Partial<Conversation>): Conversation {
  return { ...emptyConversation(conversationId), ...overrides };
}

describe("prepareMessage", () => {
  it("prepares the User's Message and the Reply, with fresh IDs and the time", () => {
    const result = prepareMessage(
      { conversation: emptyConversation(conversationId), text: "Hello" },
      ports(),
    );

    expect(result).toStrictEqual(
      ok({
        conversation: emptyConversation(conversationId),
        message: sentMessage,
        reply: { messageId: "m-2", createdAt: fixedNow },
      }),
    );
  });

  it("keeps the text as typed, surrounding space included", () => {
    const result = prepareMessage(
      { conversation: emptyConversation(conversationId), text: "  - item\n" },
      ports(),
    );

    expect(result.ok && result.value.message.parts).toStrictEqual([
      { kind: "text", text: "  - item\n" },
    ]);
  });

  it.each(["", "   ", "\n\t "])("Refuses blank text %j", (text) => {
    const result = prepareMessage(
      { conversation: emptyConversation(conversationId), text },
      ports(),
    );

    expect(result).toStrictEqual(err("blank"));
  });

  it("Refuses a Message to an Archived Conversation", () => {
    const result = prepareMessage(
      {
        conversation: conversationWith({ lifecycle: "archived" }),
        text: "Hello",
      },
      ports(),
    );

    expect(result).toStrictEqual(err("archived"));
  });

  it("Refuses a Message while a Reply is in progress", () => {
    const result = prepareMessage(
      { conversation: conversationWith({ status: "replying" }), text: "Hello" },
      ports(),
    );

    expect(result).toStrictEqual(err("replying"));
  });

  it("Refuses, without throwing, when the time cannot be read", () => {
    const result = prepareMessage(
      { conversation: emptyConversation(conversationId), text: "Hello" },
      { clock: brokenClock, ids: sequentialIds("m") },
    );

    expect(result).toStrictEqual(err("unavailable"));
  });

  it("Refuses, without throwing, when no ID can be made", () => {
    const result = prepareMessage(
      { conversation: emptyConversation(conversationId), text: "Hello" },
      { clock: fixedClock(), ids: brokenIds },
    );

    expect(result).toStrictEqual(err("unavailable"));
  });

  it("draws no ID for a Message it Refuses", () => {
    const { ids, record } = countingIds();

    prepareMessage(
      { conversation: emptyConversation(conversationId), text: "   " },
      { clock: fixedClock(), ids },
    );

    expect(record.drawn).toBe(0);
  });
});
