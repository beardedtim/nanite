import { describe, expect, it } from "vitest";
import {
  brokenClock,
  drain,
  fixedNow,
  sequentialIds,
} from "../system/testPorts";
import { emptyConversation, type Message } from "./conversation";
import type { ReplyChunk } from "./ports";
import { sendMessage } from "./sendMessage";
import {
  conversationId,
  folded,
  opening,
  reply,
  saying,
  send,
  sentMessage,
} from "./testChat";

describe("sendMessage", () => {
  it("sends the User's Message and streams the Reply until it finishes", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Hi " },
      { type: "textDelta", text: "there" },
      { type: "partFinished" },
      { type: "finished" },
    );

    const { events, result } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...opening,
      { type: "partStarted", ...reply, index: 0, kind: "text" },
      { type: "textDelta", ...reply, index: 0, text: "Hi " },
      { type: "textDelta", ...reply, index: 0, text: "there" },
      { type: "partFinished", ...reply, index: 0 },
      { type: "replyFinished", ...reply },
    ]);
    expect(result).toStrictEqual({ state: "finished" });
  });

  it("produces events the reducer folds into the finished Conversation", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Hi there" },
      { type: "partFinished" },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(folded(events)).toStrictEqual({
      id: conversationId,
      messages: [
        sentMessage,
        {
          id: "m-2",
          role: "assistant",
          parts: [{ kind: "text", text: "Hi there" }],
          createdAt: fixedNow,
          outcome: { state: "finished" },
        },
      ],
      status: "idle",
      lifecycle: "active",
    });
  });

  it("gives the Assistant the whole Conversation, ending with the new Message, and the signal", async () => {
    const earlier: Message[] = [
      { ...sentMessage, id: "old-1", parts: [{ kind: "text", text: "Hi" }] },
      {
        id: "old-2",
        role: "assistant",
        parts: [{ kind: "text", text: "Hello!" }],
        createdAt: fixedNow,
        outcome: { state: "finished" },
      },
    ];
    const { assistant, record } = saying({ type: "finished" });
    const controller = new AbortController();

    await drain(
      send(assistant, {
        conversation: {
          ...emptyConversation(conversationId),
          messages: earlier,
        },
        signal: controller.signal,
      }),
    );

    expect(record.calls).toStrictEqual([
      { messages: [...earlier, sentMessage], signal: controller.signal },
    ]);
  });

  it("numbers each Part of the Reply in order", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "One" },
      { type: "partFinished" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Two" },
      { type: "partFinished" },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(folded(events).messages[1]?.parts).toStrictEqual([
      { kind: "text", text: "One" },
      { kind: "text", text: "Two" },
    ]);
  });

  it("finishes an empty Reply with no Parts", async () => {
    const { assistant } = saying({ type: "finished" });

    const { events, result } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...opening,
      { type: "replyFinished", ...reply },
    ]);
    expect(result).toStrictEqual({ state: "finished" });
  });

  it("keeps text that arrives with no Part open, and closes Parts left open", async () => {
    const { assistant } = saying(
      { type: "textDelta", text: "Loose" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Open" },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...opening,
      { type: "partStarted", ...reply, index: 0, kind: "text" },
      { type: "textDelta", ...reply, index: 0, text: "Loose" },
      { type: "partFinished", ...reply, index: 0 },
      { type: "partStarted", ...reply, index: 1, kind: "text" },
      { type: "textDelta", ...reply, index: 1, text: "Open" },
      { type: "partFinished", ...reply, index: 1 },
      { type: "replyFinished", ...reply },
    ]);
  });

  it("skips a chunk it does not know", async () => {
    const { assistant } = saying({ type: "mystery" } as unknown as ReplyChunk, {
      type: "finished",
    });

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...opening,
      { type: "replyFinished", ...reply },
    ]);
  });

  it("skips a Part of a kind it does not know, keeping later Parts in step", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "hologram" } as unknown as ReplyChunk,
      { type: "textDelta", text: "unseen" },
      { type: "partFinished" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "kept" },
      { type: "partFinished" },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...opening,
      { type: "partStarted", ...reply, index: 0, kind: "text" },
      { type: "textDelta", ...reply, index: 0, text: "kept" },
      { type: "partFinished", ...reply, index: 0 },
      { type: "replyFinished", ...reply },
    ]);
    expect(folded(events).messages[1]?.parts).toStrictEqual([
      { kind: "text", text: "kept" },
    ]);
  });

  it("reads nothing after the Reply finishes, and lets the Assistant clean up", async () => {
    const { assistant, record } = saying(
      { type: "finished" },
      { type: "textDelta", text: "after the end" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...opening,
      { type: "replyFinished", ...reply },
    ]);
    expect(record.closed).toBe(1);
  });

  describe("what it will not send", () => {
    it.each(["", "   ", "\n\t "])(
      "sends nothing for blank text %j",
      async (text) => {
        const { assistant, record } = saying({ type: "finished" });

        const { events, result } = await drain(send(assistant, { text }));

        expect(events).toStrictEqual([]);
        expect(result).toBeUndefined();
        expect(record.calls).toHaveLength(0);
      },
    );

    it("sends text as typed, surrounding space included", async () => {
      const { assistant } = saying({ type: "finished" });

      const { events } = await drain(send(assistant, { text: "  - item\n" }));

      expect(events[0]).toMatchObject({
        message: { parts: [{ kind: "text", text: "  - item\n" }] },
      });
    });

    it("sends nothing to an Archived Conversation", async () => {
      const { assistant, record } = saying({ type: "finished" });

      const { events, result } = await drain(
        send(assistant, {
          conversation: {
            ...emptyConversation(conversationId),
            lifecycle: "archived",
          },
        }),
      );

      expect(events).toStrictEqual([]);
      expect(result).toBeUndefined();
      expect(record.calls).toHaveLength(0);
    });

    it("sends nothing while a Reply is in progress", async () => {
      const { assistant, record } = saying({ type: "finished" });

      const { events } = await drain(
        send(assistant, {
          conversation: {
            ...emptyConversation(conversationId),
            status: "replying",
          },
        }),
      );

      expect(events).toStrictEqual([]);
      expect(record.calls).toHaveLength(0);
    });
  });

  it("throws before reporting anything when the time cannot be read", async () => {
    const { assistant, record } = saying({ type: "finished" });
    const generator = sendMessage(
      { conversation: emptyConversation(conversationId), text: "Hello" },
      {
        assistant,
        clock: brokenClock,
        ids: sequentialIds("m"),
        signal: new AbortController().signal,
      },
    );

    await expect(generator.next()).rejects.toThrow("clock unavailable");
    expect(record.calls).toHaveLength(0);
  });
});
