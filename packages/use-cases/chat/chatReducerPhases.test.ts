import { describe, expect, it } from "vitest";
import { chatReducer, conversationIn } from "./chatReducer";
import type { AssistantMessage } from "./conversation";
import type { ChatEvent } from "./events";
import { aReply, conversationId, inReply as ids, stateWith } from "./testChat";

const waiting = { state: "replying", phase: "waiting" } as const;
const streaming = { state: "replying", phase: "streaming" } as const;

/** State holding a Reply that is still Waiting for the Assistant. */
function waitingFor(reply: Partial<AssistantMessage> = {}) {
  return stateWith({
    messages: [aReply({ parts: [], outcome: waiting, ...reply })],
  });
}

function replyIn(state: ReturnType<typeof stateWith>) {
  return conversationIn(state, conversationId).messages[0];
}

describe("chatReducer: a Reply's phase", () => {
  it("replyStarted moves a Waiting Reply to Streaming, keeping the Conversation replying", () => {
    const state = chatReducer(waitingFor(), { type: "replyStarted", ...ids });

    expect(conversationIn(state, conversationId)).toMatchObject({
      messages: [aReply({ parts: [], outcome: streaming })],
      status: "replying",
    });
  });

  it("replyStarted leaves a Reply that is already Streaming alone", () => {
    const before = waitingFor({ outcome: streaming });

    expect(chatReducer(before, { type: "replyStarted", ...ids })).toBe(before);
  });

  it.each<[string, ChatEvent, AssistantMessage["parts"]]>([
    [
      "partStarted",
      { type: "partStarted", ...ids, index: 0, kind: "text" },
      [{ kind: "text", text: "" }],
    ],
    [
      "textDelta",
      { type: "textDelta", ...ids, index: 0, text: "Hi" },
      [{ kind: "text", text: "Hi" }],
    ],
    ["partFinished", { type: "partFinished", ...ids, index: 0 }, []],
  ])(
    "%s moves a Waiting Reply to Streaming, keeping its content right",
    (_, event, parts) => {
      const before = waitingFor(
        event.type === "textDelta"
          ? { parts: [{ kind: "text", text: "" }] }
          : {},
      );

      expect(replyIn(chatReducer(before, event))).toStrictEqual(
        aReply({ parts, outcome: streaming }),
      );
    },
  );

  it.each<ChatEvent>([
    { type: "partStarted", ...ids, index: 3, kind: "text" },
    {
      type: "partStarted",
      ...ids,
      index: 0,
      kind: "hologram",
    } as unknown as ChatEvent,
    { type: "textDelta", ...ids, index: 2, text: "lost" },
    { type: "partFinished", ...ids, index: 7 },
  ])(
    "$type moves a Waiting Reply to Streaming even when its content is dropped",
    (event) => {
      expect(replyIn(chatReducer(waitingFor(), event))).toStrictEqual(
        aReply({ parts: [], outcome: streaming }),
      );
    },
  );

  it.each([
    ["replyFinished", { state: "finished" }],
    ["replyStopped", { state: "stopped" }],
  ] as const)("%s ends a Waiting Reply", (type, outcome) => {
    const state = chatReducer(waitingFor(), { type, ...ids });

    expect(conversationIn(state, conversationId)).toMatchObject({
      messages: [aReply({ parts: [], outcome })],
      status: "idle",
    });
  });

  it("replyFailed ends a Waiting Reply with its error", () => {
    const state = chatReducer(waitingFor(), {
      type: "replyFailed",
      ...ids,
      error: "Could not reply.",
    });

    expect(replyIn(state)).toStrictEqual(
      aReply({
        parts: [],
        outcome: { state: "failed", error: "Could not reply." },
      }),
    );
  });

  it("Stops a Waiting Reply when its Conversation is Archived", () => {
    const state = chatReducer(waitingFor(), {
      type: "conversationArchived",
      conversationId,
    });

    expect(replyIn(state)).toStrictEqual(
      aReply({ parts: [], outcome: { state: "stopped" } }),
    );
  });
});
