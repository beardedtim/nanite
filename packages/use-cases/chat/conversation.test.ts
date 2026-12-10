import { describe, expect, it } from "vitest";
import { conversationSchema, emptyConversation } from "./conversation";

const at = "2026-12-09T10:00:00.000Z";

const conversation = {
  id: "c-1",
  messages: [
    {
      id: "m-1",
      role: "user",
      parts: [{ kind: "text", text: "Hi" }],
      createdAt: at,
    },
    {
      id: "m-2",
      role: "assistant",
      parts: [{ kind: "text", text: "Hello" }],
      createdAt: at,
      outcome: { state: "failed", error: "Could not finish." },
    },
  ],
  status: "idle",
  lifecycle: "archived",
};

describe("conversationSchema", () => {
  it("accepts a Conversation as plain JSON", () => {
    expect(conversationSchema.parse(conversation)).toStrictEqual(conversation);
  });

  it("accepts an empty Conversation", () => {
    expect(conversationSchema.safeParse(emptyConversation("c-1")).success).toBe(
      true,
    );
  });

  it.each([
    ["a Part of an unknown kind", { kind: "hologram" }],
    ["a text Part without text", { kind: "text" }],
  ])("rejects %s", (_, part) => {
    const invalid = {
      ...conversation,
      messages: [{ ...conversation.messages[0], parts: [part] }],
    };

    expect(conversationSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects an Assistant Message without an outcome", () => {
    const { outcome: _, ...noOutcome } = conversation.messages[1] as {
      outcome: unknown;
    };

    expect(
      conversationSchema.safeParse({ ...conversation, messages: [noOutcome] })
        .success,
    ).toBe(false);
  });
});
