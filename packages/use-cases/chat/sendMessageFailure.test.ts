import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import type { AssistantApi } from "./ports";
import { replyCutOffMessage, replyFailedMessage } from "./sendMessage";
import {
  fakeAssistant,
  folded,
  opening,
  reply,
  saying,
  send,
} from "./testChat";

describe("sendMessage failure", () => {
  it("fails mid-Reply with a message for the User, keeping the text so far", async () => {
    const { assistant, record } = fakeAssistant(function* () {
      yield { type: "partStarted", kind: "text" };
      yield { type: "textDelta", text: "Half a" };
      throw new Error("ECONNRESET at Socket.onread (net.js:42)");
    });

    const { events, result } = await drain(send(assistant));

    expect(events.slice(-2)).toStrictEqual([
      { type: "partFinished", ...reply, index: 0 },
      { type: "replyFailed", ...reply, error: replyFailedMessage },
    ]);
    expect(result).toStrictEqual({
      state: "failed",
      error: replyFailedMessage,
    });
    expect(replyFailedMessage).not.toContain("ECONNRESET");
    expect(folded(events).messages[1]).toMatchObject({
      parts: [{ kind: "text", text: "Half a" }],
      outcome: { state: "failed", error: replyFailedMessage },
    });
    expect(record.closed).toBe(1);
  });

  it("fails when the Assistant cannot start a Reply", async () => {
    const assistant: AssistantApi = {
      reply: () => {
        throw new Error("no service");
      },
    };

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...opening,
      { type: "replyFailed", ...reply, error: replyFailedMessage },
    ]);
  });

  it("fails, not Stops, on an AbortError the User did not ask for", async () => {
    const { assistant } = fakeAssistant(function* () {
      yield { type: "textDelta", text: "Partial" };
      throw new DOMException("The operation timed out.", "AbortError");
    });

    const { events } = await drain(send(assistant));

    expect(events.at(-1)).toStrictEqual({
      type: "replyFailed",
      ...reply,
      error: replyFailedMessage,
    });
  });

  it("fails when the Assistant's stream ends without finishing", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Cut" },
    );

    const { events, result } = await drain(send(assistant));

    expect(events.at(-1)).toStrictEqual({
      type: "replyFailed",
      ...reply,
      error: replyCutOffMessage,
    });
    expect(result).toStrictEqual({
      state: "failed",
      error: replyCutOffMessage,
    });
  });
});
