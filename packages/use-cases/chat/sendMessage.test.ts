import { describe, expect, it } from "vitest";
import { drain, fixedNow } from "../system/testPorts";
import { emptyConversation, type Message } from "./conversation";
import type { ReplyChunk } from "./ports";
import {
  conversationId,
  folded,
  reply,
  requested,
  saying,
  send,
  sentMessage,
  started,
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
      ...requested,
      ...started,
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

  it("asks for the Reply with a Reply request and the signal, with no previous Message in a new Conversation", async () => {
    const { assistant, record } = saying({ type: "finished" });
    const controller = new AbortController();

    await drain(send(assistant, { signal: controller.signal }));

    expect(record.calls).toStrictEqual([
      {
        request: {
          conversationId,
          replyId: "m-2",
          message: sentMessage,
          previous: undefined,
        },
        signal: controller.signal,
      },
    ]);
  });

  it("sends the last Message of the Conversation as the previous one, not the whole history", async () => {
    const answer: Message = {
      id: "old-2",
      role: "assistant",
      parts: [{ kind: "text", text: "Hello!" }],
      createdAt: fixedNow,
      outcome: { state: "finished" },
    };
    const earlier: Message[] = [
      { ...sentMessage, id: "old-1", parts: [{ kind: "text", text: "Hi" }] },
      answer,
    ];
    const { assistant, record } = saying({ type: "finished" });

    await drain(
      send(assistant, {
        conversation: {
          ...emptyConversation(conversationId),
          messages: earlier,
        },
      }),
    );

    expect(record.calls.map((call) => call.request)).toStrictEqual([
      {
        conversationId,
        replyId: "m-2",
        message: sentMessage,
        previous: answer,
      },
    ]);
  });

  it("sends a Stopped Reply as the previous Message as it is stored, with only what was shown", async () => {
    const stopped: Message = {
      id: "old-2",
      role: "assistant",
      parts: [{ kind: "text", text: "Half an ans" }],
      createdAt: fixedNow,
      outcome: { state: "stopped" },
    };
    const { assistant, record } = saying({ type: "finished" });

    await drain(
      send(assistant, {
        conversation: {
          ...emptyConversation(conversationId),
          messages: [{ ...sentMessage, id: "old-1" }, stopped],
        },
      }),
    );

    expect(record.calls[0]?.request.previous).toStrictEqual(stopped);
  });

  it("gives the Reply the ID it sent as replyId", async () => {
    const { assistant, record } = saying(
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Hi" },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    const replyId = record.calls[0]?.request.replyId;
    expect(replyId).toBe(reply.messageId);
    expect(folded(events).messages.map((message) => message.id)).toStrictEqual([
      sentMessage.id,
      replyId,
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

  it("streams Thinking as its own Part, numbered with the text after it", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "thinking" },
      { type: "textDelta", text: "Weighing it" },
      { type: "partFinished" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Grace" },
      { type: "partFinished" },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      { type: "partStarted", ...reply, index: 0, kind: "thinking" },
      { type: "textDelta", ...reply, index: 0, text: "Weighing it" },
      { type: "partFinished", ...reply, index: 0 },
      { type: "partStarted", ...reply, index: 1, kind: "text" },
      { type: "textDelta", ...reply, index: 1, text: "Grace" },
      { type: "partFinished", ...reply, index: 1 },
      { type: "replyFinished", ...reply },
    ]);
    expect(folded(events).messages[1]?.parts).toStrictEqual([
      { kind: "thinking", text: "Weighing it" },
      { kind: "text", text: "Grace" },
    ]);
  });

  it("finishes an empty Reply with no Parts", async () => {
    const { assistant } = saying({ type: "finished" });

    const { events, result } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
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
      ...requested,
      ...started,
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
      ...requested,
      ...started,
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
      ...requested,
      ...started,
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
      ...requested,
      ...started,
      { type: "replyFinished", ...reply },
    ]);
    expect(record.closed).toBe(1);
  });
});
