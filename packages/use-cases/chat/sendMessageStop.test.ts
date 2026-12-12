import { describe, expect, it } from "vitest";
import { drain } from "../system/testPorts";
import type { AssistantApi, ReplyChunk } from "./ports";
import {
  endOnAbort,
  fakeAssistant,
  folded,
  never,
  pullUntil,
  rejectOnAbort,
  reply,
  requested,
  saying,
  send,
  started,
} from "./testChat";

describe("sendMessage Stop", () => {
  it("Stops at once, without asking the Assistant, when already aborted", async () => {
    const { assistant, record } = saying({ type: "finished" });
    const controller = new AbortController();
    controller.abort();

    const { events, result } = await drain(
      send(assistant, { signal: controller.signal }),
    );

    expect(events).toStrictEqual([
      ...requested,
      { type: "replyStopped", ...reply },
    ]);
    expect(result).toStrictEqual({ state: "stopped" });
    expect(record.calls).toHaveLength(0);
  });

  it("Stops mid-Reply, keeping the text so far, when the Assistant ends quietly", async () => {
    const { assistant, record } = fakeAssistant(async function* (signal) {
      yield { type: "partStarted", kind: "text" };
      yield { type: "textDelta", text: "Half a" };
      await endOnAbort(signal);
    });
    const controller = new AbortController();
    const generator = send(assistant, { signal: controller.signal });

    const before = await pullUntil(generator, (e) => e.type === "textDelta");
    controller.abort();
    const { events, result } = await drain(generator, before);

    expect(events.slice(-2)).toStrictEqual([
      { type: "partFinished", ...reply, index: 0 },
      { type: "replyStopped", ...reply },
    ]);
    expect(result).toStrictEqual({ state: "stopped" });
    expect(folded(events).messages[1]).toMatchObject({
      parts: [{ kind: "text", text: "Half a" }],
      outcome: { state: "stopped" },
    });
    expect(record.closed).toBe(1);
  });

  it("Stops, not fails, when the Assistant's stream rejects on the abort", async () => {
    // A bug: the port asks the Assistant to end quietly, not reject.
    const { assistant } = fakeAssistant(async function* (signal) {
      yield { type: "textDelta", text: "Half a" };
      await rejectOnAbort(signal);
    });
    const controller = new AbortController();
    const generator = send(assistant, { signal: controller.signal });

    const before = await pullUntil(generator, (e) => e.type === "textDelta");
    controller.abort();
    const { events, result } = await drain(generator, before);

    expect(events.at(-1)).toStrictEqual({ type: "replyStopped", ...reply });
    expect(result).toStrictEqual({ state: "stopped" });
  });

  it("Stops promptly even when the Assistant ignores the signal", async () => {
    let wentQuiet: () => void = () => undefined;
    const quiet = new Promise<void>((resolve) => {
      wentQuiet = resolve;
    });
    const { assistant } = fakeAssistant(async function* () {
      yield { type: "textDelta", text: "Thinking" };
      wentQuiet();
      await never();
    });
    const controller = new AbortController();
    const generator = send(assistant, { signal: controller.signal });

    const before = await pullUntil(generator, (e) => e.type === "textDelta");
    const rest = drain(generator, before);
    await quiet;
    controller.abort();
    const { events, result } = await rest;

    expect(events.at(-1)).toStrictEqual({ type: "replyStopped", ...reply });
    expect(result).toStrictEqual({ state: "stopped" });
  });

  it("counts any error the Assistant throws after the abort as Stopped", async () => {
    // The Assistant hears the abort first and fails its pending read with an
    // error that is not an AbortError, as a closed socket might.
    let reading: () => void = () => undefined;
    const pendingRead = new Promise<void>((resolve) => {
      reading = resolve;
    });
    const assistant: AssistantApi = {
      reply: (_, signal) => {
        const failed = new Promise<never>((_resolve, reject) => {
          signal.addEventListener("abort", () =>
            reject(new Error("socket closed")),
          );
        });
        let sent = false;
        return {
          [Symbol.asyncIterator]: () => ({
            next: () => {
              if (sent) {
                reading();
                return failed;
              }
              sent = true;
              return Promise.resolve({
                done: false,
                value: { type: "textDelta", text: "Partial" },
              });
            },
          }),
        };
      },
    };
    const controller = new AbortController();
    const generator = send(assistant, { signal: controller.signal });

    const before = await pullUntil(generator, (e) => e.type === "textDelta");
    const rest = drain(generator, before);
    await pendingRead;
    controller.abort();
    const { events } = await rest;

    expect(events.at(-1)).toStrictEqual({ type: "replyStopped", ...reply });
  });

  it("ignores chunks the Assistant sends after the abort", async () => {
    const controller = new AbortController();
    const { assistant } = fakeAssistant(function* () {
      yield { type: "textDelta", text: "Kept" };
      controller.abort();
      yield { type: "textDelta", text: "Dropped" };
      yield { type: "finished" };
    });

    const { events } = await drain(
      send(assistant, { signal: controller.signal }),
    );

    expect(folded(events).messages[1]).toMatchObject({
      parts: [{ kind: "text", text: "Kept" }],
      outcome: { state: "stopped" },
    });
  });

  it("Stops, not fails, when the Assistant reports a failure after the abort", async () => {
    const controller = new AbortController();
    const { assistant } = fakeAssistant(function* () {
      yield { type: "textDelta", text: "Kept" };
      controller.abort();
      yield {
        type: "failed",
        error: { kind: "unavailable", detail: "socket closed" },
      };
    });

    const { events, result } = await drain(
      send(assistant, { signal: controller.signal }),
    );

    expect(events.at(-1)).toStrictEqual({ type: "replyStopped", ...reply });
    expect(result).toStrictEqual({ state: "stopped" });
  });

  it("Stops, not fails, when something goes wrong after the abort", async () => {
    const { assistant } = fakeAssistant(() => ({
      [Symbol.asyncIterator]: () => ({ next: never }),
    }));
    const controller = new AbortController();
    const generator = send(assistant, { signal: controller.signal });

    await pullUntil(generator, (e) => e.type === "replyRequested");
    controller.abort();
    const thrown = await generator.throw(new Error("boom"));

    expect(thrown).toStrictEqual({
      done: false,
      value: { type: "replyStopped", ...reply },
    });
  });

  describe("with an Assistant whose reads resolve at once and ignore Stop", () => {
    /** Enough reads to show a Stop was ignored, without streaming forever. */
    const readLimit = 50;

    /**
     * Streams `chunks`, then repeats the last one until `readLimit` reads,
     * ignoring the signal and `return()`.
     */
    function eager(...chunks: ReplyChunk[]): AssistantApi {
      return {
        reply: () => {
          let read = 0;
          return {
            [Symbol.asyncIterator]: () => ({
              next: () => {
                const value =
                  read < readLimit
                    ? chunks[Math.min(read, chunks.length - 1)]
                    : undefined;
                read += 1;
                return Promise.resolve(
                  value === undefined
                    ? { done: true, value: undefined }
                    : { done: false, value },
                );
              },
            }),
          };
        },
      };
    }

    it("Stops after the next read instead of streaming on", async () => {
      const controller = new AbortController();
      const generator = send(eager({ type: "textDelta", text: "tick" }), {
        signal: controller.signal,
      });

      const before = await pullUntil(generator, (e) => e.type === "textDelta");
      controller.abort();
      const { events, result } = await drain(generator, before);

      expect(events).toStrictEqual([
        ...requested,
        ...started,
        { type: "partStarted", ...reply, index: 0, kind: "text" },
        { type: "textDelta", ...reply, index: 0, text: "tick" },
        { type: "partFinished", ...reply, index: 0 },
        { type: "replyStopped", ...reply },
      ]);
      expect(result).toStrictEqual({ state: "stopped" });
    });

    it("records a Stopped Reply as Stopped even if it would finish next", async () => {
      const controller = new AbortController();
      const generator = send(
        eager({ type: "textDelta", text: "tick" }, { type: "finished" }),
        { signal: controller.signal },
      );

      const before = await pullUntil(generator, (e) => e.type === "textDelta");
      controller.abort();
      const { events, result } = await drain(generator, before);

      expect(events.at(-1)).toStrictEqual({ type: "replyStopped", ...reply });
      expect(result).toStrictEqual({ state: "stopped" });
    });
    it("drops a chunk that arrives in the same moment as the Stop", async () => {
      const controller = new AbortController();
      let read = 0;
      const assistant: AssistantApi = {
        reply: () => ({
          [Symbol.asyncIterator]: () => ({
            next: () => {
              read += 1;
              if (read === 2) {
                controller.abort();
              }
              return Promise.resolve(
                read < readLimit
                  ? {
                      done: false,
                      value: { type: "textDelta", text: `tick ${read}` },
                    }
                  : { done: true, value: undefined },
              );
            },
          }),
        }),
      };

      const { events } = await drain(
        send(assistant, { signal: controller.signal }),
      );

      expect(folded(events).messages[1]).toMatchObject({
        parts: [{ kind: "text", text: "tick 1" }],
        outcome: { state: "stopped" },
      });
    });
  });
});
