import { describe, expect, it } from "vitest";
import { chatReducer, conversationIn, initialChatState } from "./chatReducer";
import type { ChatEvent } from "./events";
import {
  aReply,
  conversationId,
  fold,
  inReply as ids,
  question,
  stateWith,
} from "./testChat";

describe("chatReducer: Reply endings, unknown IDs and archiving", () => {
  describe("how a Reply ends", () => {
    it.each([
      ["replyFinished", { state: "finished" }],
      ["replyStopped", { state: "stopped" }],
    ] as const)(
      "%s keeps the Reply's text and makes the Conversation idle",
      (type, outcome) => {
        const state = chatReducer(stateWith(), { type, ...ids });

        expect(conversationIn(state, conversationId)).toStrictEqual({
          id: conversationId,
          messages: [question, aReply({ outcome })],
          status: "idle",
          lifecycle: "active",
        });
      },
    );

    it("replyFailed keeps the Reply's text, records the error and makes the Conversation idle", () => {
      const state = chatReducer(stateWith(), {
        type: "replyFailed",
        ...ids,
        error: "Could not reply.",
      });

      expect(conversationIn(state, conversationId)).toStrictEqual({
        id: conversationId,
        messages: [
          question,
          aReply({ outcome: { state: "failed", error: "Could not reply." } }),
        ],
        status: "idle",
        lifecycle: "active",
      });
    });

    it.each<ChatEvent>([
      { type: "replyStarted", ...ids },
      { type: "partStarted", ...ids, index: 1, kind: "text" },
      { type: "textDelta", ...ids, index: 0, text: " too late" },
      { type: "partFinished", ...ids, index: 0 },
      { type: "replyFinished", ...ids },
      { type: "replyStopped", ...ids },
      { type: "replyFailed", ...ids, error: "late" },
    ])("ignores $type once the Reply has ended", (event) => {
      const ended = chatReducer(stateWith(), { type: "replyStopped", ...ids });

      expect(chatReducer(ended, event)).toBe(ended);
    });

    it("ignores Reply events naming the User's Message", () => {
      const before = stateWith();

      const state = fold(before, [
        { type: "replyStarted", conversationId, messageId: "m-1" },
        {
          type: "textDelta",
          conversationId,
          messageId: "m-1",
          index: 0,
          text: "x",
        },
        { type: "replyFinished", conversationId, messageId: "m-1" },
      ]);

      expect(state).toBe(before);
    });
  });
  describe("unknown IDs", () => {
    it.each<ChatEvent>([
      { type: "replyStarted", ...ids, conversationId: "nope" },
      {
        type: "partStarted",
        ...ids,
        conversationId: "nope",
        index: 0,
        kind: "text",
      },
      {
        type: "textDelta",
        ...ids,
        conversationId: "nope",
        index: 0,
        text: "x",
      },
      { type: "replyFinished", ...ids, conversationId: "nope" },
      { type: "replyStopped", ...ids, conversationId: "nope" },
      { type: "replyFailed", ...ids, conversationId: "nope", error: "x" },
    ])("ignores $type for a Conversation it does not hold", (event) => {
      const before = stateWith();

      expect(chatReducer(before, event)).toBe(before);
    });

    it.each<ChatEvent>([
      { type: "replyStarted", ...ids, messageId: "nope" },
      { type: "textDelta", ...ids, messageId: "nope", index: 0, text: "x" },
      { type: "partFinished", ...ids, messageId: "nope", index: 0 },
      { type: "replyFinished", ...ids, messageId: "nope" },
      { type: "replyFailed", ...ids, messageId: "nope", error: "x" },
    ])("ignores $type for a Message it does not hold", (event) => {
      const before = stateWith();

      expect(chatReducer(before, event)).toBe(before);
    });
  });
  describe("archiving", () => {
    it("archives a Conversation, keeping its Messages and any Reply that has ended", () => {
      const finished = aReply({ outcome: { state: "finished" } });

      const state = chatReducer(
        stateWith({ status: "idle", messages: [question, finished] }),
        { type: "conversationArchived", conversationId },
      );

      expect(conversationIn(state, conversationId)).toStrictEqual({
        id: conversationId,
        messages: [question, finished],
        status: "idle",
        lifecycle: "archived",
      });
    });

    it("unarchives a Conversation so it takes Messages again", () => {
      const state = fold(stateWith({ status: "idle", lifecycle: "archived" }), [
        { type: "conversationUnarchived", conversationId },
        {
          type: "messageSent",
          conversationId,
          message: { ...question, id: "m-2" },
        },
      ]);

      expect(conversationIn(state, conversationId)).toMatchObject({
        lifecycle: "active",
        messages: [question, aReply(), { ...question, id: "m-2" }],
      });
    });

    it("archives a Conversation it has not seen", () => {
      const state = chatReducer(initialChatState, {
        type: "conversationArchived",
        conversationId: "new",
      });

      expect(conversationIn(state, "new")).toStrictEqual({
        id: "new",
        messages: [],
        status: "idle",
        lifecycle: "archived",
      });
    });

    it("Stops a Reply in progress when its Conversation is Archived, keeping what it said", () => {
      const state = chatReducer(stateWith(), {
        type: "conversationArchived",
        conversationId,
      });

      expect(conversationIn(state, conversationId)).toStrictEqual({
        id: conversationId,
        messages: [question, aReply({ outcome: { state: "stopped" } })],
        status: "idle",
        lifecycle: "archived",
      });
    });

    it("ignores a Reply's late Parts and ending once its Conversation is Archived", () => {
      const state = fold(stateWith(), [
        { type: "conversationArchived", conversationId },
        { type: "textDelta", ...ids, index: 0, text: ", more" },
        { type: "replyFailed", ...ids, error: "Could not reply." },
      ]);

      expect(conversationIn(state, conversationId)).toStrictEqual({
        id: conversationId,
        messages: [question, aReply({ outcome: { state: "stopped" } })],
        status: "idle",
        lifecycle: "archived",
      });
    });
  });
});
