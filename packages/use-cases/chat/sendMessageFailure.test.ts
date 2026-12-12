import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import type { AssistantApi, ReplyChunk } from "./ports";
import { replyCutOffMessage, replyFailedMessage } from "./sendMessage";
import {
  fakeAssistant,
  folded,
  pullUntil,
  reply,
  requested,
  saying,
  send,
  started,
} from "./testChat";

const unavailable: ReplyChunk = {
  type: "failed",
  error: { kind: "unavailable", detail: "ECONNRESET at Socket.onread" },
};

describe("sendMessage failure", () => {
  it("fails without starting the Reply when the Assistant reports a failure first", async () => {
    const { assistant, record } = saying(unavailable, { type: "finished" });

    const { events, result } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      { type: "replyFailed", ...reply, error: replyFailedMessage },
    ]);
    expect(result).toStrictEqual({
      state: "failed",
      error: replyFailedMessage,
    });
    expect(record.closed).toBe(1);
  });

  it("fails mid-Reply when the Assistant reports a failure, keeping the text so far", async () => {
    const { assistant, record } = saying(
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Half a" },
      unavailable,
      { type: "textDelta", text: " never shown" },
      { type: "finished" },
    );

    const { events, result } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      { type: "partStarted", ...reply, index: 0, kind: "text" },
      { type: "textDelta", ...reply, index: 0, text: "Half a" },
      { type: "partFinished", ...reply, index: 0 },
      { type: "replyFailed", ...reply, error: replyFailedMessage },
    ]);
    expect(result).toStrictEqual({
      state: "failed",
      error: replyFailedMessage,
    });
    expect(folded(events).messages[1]).toMatchObject({
      parts: [{ kind: "text", text: "Half a" }],
      outcome: { state: "failed", error: replyFailedMessage },
    });
    expect(record.closed).toBe(1);
  });

  // The cases below have the Assistant throw or reject: a bug, not an
  // expected failure. They are Chat's bug-path tests: the safety net still
  // ends the Reply as failed, and nothing escapes `sendMessage`.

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
      ...requested,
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

  it("fails, not throws, when something goes wrong as the Reply starts", async () => {
    const { assistant, record } = saying({ type: "finished" });
    const generator = send(assistant);

    await pullUntil(generator, (e) => e.type === "replyRequested");
    const thrown = await generator.throw(new Error("boom"));
    const { result } = await drain(generator);

    expect(thrown).toStrictEqual({
      done: false,
      value: { type: "replyFailed", ...reply, error: replyFailedMessage },
    });
    expect(result).toStrictEqual({
      state: "failed",
      error: replyFailedMessage,
    });
    expect(record.calls).toHaveLength(0);
  });

  it("fails with the text so far, closing open Parts, when something goes wrong mid-Part", async () => {
    const { assistant, record } = saying(
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Half" },
      { type: "finished" },
    );
    const generator = send(assistant);

    await pullUntil(generator, (e) => e.type === "textDelta");
    const thrown = await generator.throw(new Error("boom"));
    const { events } = await drain(
      generator,
      thrown.done === true ? [] : [thrown.value],
    );

    expect(events).toStrictEqual([
      { type: "partFinished", ...reply, index: 0 },
      { type: "replyFailed", ...reply, error: replyFailedMessage },
    ]);
    expect(record.closed).toBe(1);
  });

  it("carries on, not throws, when something goes wrong as the Reply ends", async () => {
    const { assistant } = saying(
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Cut" },
    );
    const generator = send(assistant);

    await pullUntil(generator, (e) => e.type === "partFinished");
    const thrown = await generator.throw(new Error("boom"));
    const { result } = await drain(generator);

    expect(thrown).toStrictEqual({
      done: false,
      value: { type: "replyFailed", ...reply, error: replyCutOffMessage },
    });
    expect(result).toStrictEqual({
      state: "failed",
      error: replyCutOffMessage,
    });
  });

  it("keeps how the Reply ended when something goes wrong after its ending", async () => {
    const { assistant } = saying({ type: "finished" });
    const generator = send(assistant);

    await pullUntil(generator, (e) => e.type === "replyFinished");
    const thrown = await generator.throw(new Error("boom"));

    expect(thrown).toStrictEqual({ done: true, value: { state: "finished" } });
  });
});
