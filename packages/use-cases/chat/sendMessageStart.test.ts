import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import type { ReplyChunk } from "./ports";
import { replyCutOffMessage, replyFailedMessage } from "./sendMessage";
import {
  endOnAbort,
  fakeAssistant,
  folded,
  never,
  pullUntil,
  reply,
  requested,
  saying,
  send,
  started,
} from "./testChat";

describe("sendMessage start", () => {
  it("starts the Reply when the Assistant sends `started`, before any Part", async () => {
    const { assistant } = saying(
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Hi" },
      { type: "partFinished" },
      { type: "finished" },
    );

    const { events, result } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      { type: "partStarted", ...reply, index: 0, kind: "text" },
      { type: "textDelta", ...reply, index: 0, text: "Hi" },
      { type: "partFinished", ...reply, index: 0 },
      { type: "replyFinished", ...reply },
    ]);
    expect(result).toStrictEqual({ state: "finished" });
  });

  it("reports the start as soon as it arrives, while the Assistant says nothing yet", async () => {
    const { assistant } = fakeAssistant(async function* () {
      yield { type: "started" };
      await never();
    });
    const generator = send(assistant);

    const events = await pullUntil(generator, (e) => e.type === "replyStarted");

    expect(events).toStrictEqual([...requested, ...started]);
    expect(folded(events).messages[1]).toMatchObject({
      outcome: { state: "replying", phase: "streaming" },
    });
  });

  it("fails, not throws, when something goes wrong as the Reply starts streaming", async () => {
    const { assistant, record } = saying(
      { type: "started" },
      { type: "finished" },
    );
    const generator = send(assistant);

    await pullUntil(generator, (e) => e.type === "replyStarted");
    const thrown = await generator.throw(new Error("boom"));

    expect(thrown).toStrictEqual({
      done: false,
      value: { type: "replyFailed", ...reply, error: replyFailedMessage },
    });
    expect(record.closed).toBe(1);
  });

  it("ignores a second `started`", async () => {
    const { assistant } = saying(
      { type: "started" },
      { type: "started" },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      { type: "replyFinished", ...reply },
    ]);
  });

  it("starts the Reply on its first Part chunk when the Assistant sends no `started`, and ignores a later one", async () => {
    const { assistant } = saying(
      { type: "textDelta", text: "Hi" },
      { type: "started" },
      { type: "finished" },
    );

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      { type: "partStarted", ...reply, index: 0, kind: "text" },
      { type: "textDelta", ...reply, index: 0, text: "Hi" },
      { type: "partFinished", ...reply, index: 0 },
      { type: "replyFinished", ...reply },
    ]);
  });

  it("starts the Reply on `finished` when nothing came before it", async () => {
    const { assistant } = saying({ type: "finished" });

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      ...started,
      { type: "replyFinished", ...reply },
    ]);
  });

  it.each<[string, ReplyChunk]>([
    ["a chunk it does not know", { type: "mystery" } as unknown as ReplyChunk],
    [
      "a Part of a kind it does not know",
      { type: "partStarted", kind: "hologram" } as unknown as ReplyChunk,
    ],
  ])(
    "starts the Reply on %s, though it yields no Part event",
    async (_, chunk) => {
      const { assistant } = fakeAssistant(async function* () {
        yield chunk;
        await never();
      });
      const generator = send(assistant);

      const events = await pullUntil(
        generator,
        (e) => e.type === "replyStarted",
      );

      expect(events).toStrictEqual([...requested, ...started]);
    },
  );

  it("Stops a Waiting Reply without starting it", async () => {
    let asked: () => void = () => undefined;
    const wasAsked = new Promise<void>((resolve) => {
      asked = resolve;
    });
    const { assistant } = fakeAssistant(async function* (signal) {
      asked();
      await endOnAbort(signal);
      // Ends quietly on the Stop, never having started.
      yield* [];
    });
    const controller = new AbortController();
    const rest = drain(send(assistant, { signal: controller.signal }));

    await wasAsked;
    controller.abort();
    const { events, result } = await rest;

    expect(events).toStrictEqual([
      ...requested,
      { type: "replyStopped", ...reply },
    ]);
    expect(result).toStrictEqual({ state: "stopped" });
  });

  it("fails a Waiting Reply without starting it when the Assistant throws", async () => {
    const { assistant } = fakeAssistant(() => {
      throw new Error("no service");
    });

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      { type: "replyFailed", ...reply, error: replyFailedMessage },
    ]);
  });

  it("fails a Waiting Reply without starting it when the stream ends empty", async () => {
    const { assistant } = saying();

    const { events } = await drain(send(assistant));

    expect(events).toStrictEqual([
      ...requested,
      { type: "replyFailed", ...reply, error: replyCutOffMessage },
    ]);
  });
});
