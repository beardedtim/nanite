import { describe, expect, it } from "vitest";
import { fixedNow } from "../system/testPorts";
import { chatReducer, conversationIn, initialChatState } from "./chatReducer";
import type { UserMessage } from "./conversation";
import type { ChatEvent } from "./events";
import {
  aReply,
  conversationId,
  fold,
  inReply as ids,
  question,
  stateWith,
} from "./testChat";

describe("chatReducer", () => {
  it("starts with no Conversations", () => {
    expect(initialChatState.size).toBe(0);
  });

  it("treats a Conversation it has not seen as empty, active and idle", () => {
    expect(conversationIn(initialChatState, "new")).toStrictEqual({
      id: "new",
      messages: [],
      status: "idle",
      lifecycle: "active",
    });
  });

  describe("messageSent", () => {
    it("starts a Conversation it has not seen with the User's Message", () => {
      const state = chatReducer(initialChatState, {
        type: "messageSent",
        conversationId,
        message: question,
      });

      expect(conversationIn(state, conversationId)).toStrictEqual({
        id: conversationId,
        messages: [question],
        status: "idle",
        lifecycle: "active",
      });
    });

    it("adds the User's Message after the ones already there", () => {
      const next: UserMessage = { ...question, id: "m-2" };
      const before = stateWith({ status: "idle" });

      const state = chatReducer(before, {
        type: "messageSent",
        conversationId,
        message: next,
      });

      expect(conversationIn(state, conversationId).messages).toStrictEqual([
        question,
        aReply(),
        next,
      ]);
    });

    it("leaves other Conversations and the old state alone", () => {
      const before = stateWith();
      const other = conversationIn(before, conversationId);

      const state = chatReducer(before, {
        type: "messageSent",
        conversationId: "c-2",
        message: question,
      });

      expect(conversationIn(state, conversationId)).toBe(other);
      expect(before.has("c-2")).toBe(false);
    });

    it("adds nothing to an Archived Conversation", () => {
      const before = stateWith({ status: "idle", lifecycle: "archived" });

      const state = chatReducer(before, {
        type: "messageSent",
        conversationId,
        message: { ...question, id: "m-2" },
      });

      expect(state).toBe(before);
    });
  });

  describe("replyRequested", () => {
    it("adds an empty, Waiting Reply and marks the Conversation replying", () => {
      const before = chatReducer(initialChatState, {
        type: "messageSent",
        conversationId,
        message: question,
      });

      const state = chatReducer(before, {
        type: "replyRequested",
        ...ids,
        createdAt: fixedNow,
      });

      expect(conversationIn(state, conversationId)).toStrictEqual({
        id: conversationId,
        messages: [
          question,
          aReply({
            parts: [],
            outcome: { state: "replying", phase: "waiting" },
          }),
        ],
        status: "replying",
        lifecycle: "active",
      });
    });

    it("starts no Reply in an Archived Conversation", () => {
      const before = stateWith({
        messages: [question],
        status: "idle",
        lifecycle: "archived",
      });

      const state = chatReducer(before, {
        type: "replyRequested",
        ...ids,
        createdAt: fixedNow,
      });

      expect(state).toBe(before);
    });
  });

  describe("Parts", () => {
    const empty = stateWith({ messages: [question, aReply({ parts: [] })] });

    it("adds an empty text Part when one starts", () => {
      const state = chatReducer(empty, {
        type: "partStarted",
        ...ids,
        index: 0,
        kind: "text",
      });

      expect(conversationIn(state, conversationId).messages[1]).toStrictEqual(
        aReply({ parts: [{ kind: "text", text: "" }] }),
      );
    });

    it("appends each text delta to its Part", () => {
      const state = fold(empty, [
        { type: "partStarted", ...ids, index: 0, kind: "text" },
        { type: "textDelta", ...ids, index: 0, text: "A " },
        { type: "textDelta", ...ids, index: 0, text: "framework" },
        { type: "partFinished", ...ids, index: 0 },
        { type: "partStarted", ...ids, index: 1, kind: "text" },
        { type: "textDelta", ...ids, index: 1, text: "for apps" },
      ]);

      expect(
        conversationIn(state, conversationId).messages[1]?.parts,
      ).toStrictEqual([
        { kind: "text", text: "A framework" },
        { kind: "text", text: "for apps" },
      ]);
    });

    it("fills a Thinking Part with its deltas, apart from the text after it", () => {
      const state = fold(empty, [
        { type: "partStarted", ...ids, index: 0, kind: "thinking" },
        { type: "textDelta", ...ids, index: 0, text: "Weighing " },
        { type: "textDelta", ...ids, index: 0, text: "the question" },
        { type: "partFinished", ...ids, index: 0 },
        { type: "partStarted", ...ids, index: 1, kind: "text" },
        { type: "textDelta", ...ids, index: 1, text: "Grace" },
      ]);

      expect(
        conversationIn(state, conversationId).messages[1]?.parts,
      ).toStrictEqual([
        { kind: "thinking", text: "Weighing the question" },
        { kind: "text", text: "Grace" },
      ]);
    });

    it("changes nothing when a Part of a Streaming Reply finishes", () => {
      const before = stateWith();

      const state = chatReducer(before, {
        type: "partFinished",
        ...ids,
        index: 0,
      });

      expect(state).toBe(before);
    });

    it("ignores a Part that does not start at the end of the Reply", () => {
      const before = stateWith();

      const state = fold(before, [
        { type: "partStarted", ...ids, index: 0, kind: "text" },
        { type: "partStarted", ...ids, index: 2, kind: "text" },
      ]);

      expect(state).toBe(before);
    });

    it("ignores a delta for a Part the Reply does not have", () => {
      const before = stateWith();

      const state = chatReducer(before, {
        type: "textDelta",
        ...ids,
        index: 1,
        text: "lost",
      });

      expect(state).toBe(before);
    });

    it("ignores a Part of a kind it does not know", () => {
      const before = stateWith();
      const unknownKind = {
        type: "partStarted",
        ...ids,
        index: 1,
        kind: "hologram",
      } as unknown as ChatEvent;

      expect(chatReducer(before, unknownKind)).toBe(before);
    });
  });

  it("leaves state alone for an event it does not know", () => {
    const before = stateWith();
    const unknown = {
      type: "somethingNew",
      conversationId,
    } as unknown as ChatEvent;

    expect(chatReducer(before, unknown)).toBe(before);
  });
});
