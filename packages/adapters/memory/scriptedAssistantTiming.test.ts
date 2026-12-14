import type { ReplyChunk } from "@nanite/use-cases";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createScriptedAssistant, type ScriptStep } from "./scriptedAssistant";
import { hello } from "./testRequests";

/**
 * A signal that records the abort listeners still attached to it, so a test
 * can see what the stream leaves behind.
 */
function recordingSignal() {
  const controller = new AbortController();
  const attached = new Set<unknown>();
  const signal = {
    get aborted() {
      return controller.signal.aborted;
    },
    get reason() {
      return controller.signal.reason as unknown;
    },
    addEventListener: (
      type: string,
      listener: () => void,
      options?: AddEventListenerOptions,
    ) => {
      attached.add(listener);
      controller.signal.addEventListener(type, listener, options);
    },
    removeEventListener: (type: string, listener: () => void) => {
      attached.delete(listener);
      controller.signal.removeEventListener(type, listener);
    },
  } as unknown as AbortSignal;
  return { controller, signal, attached };
}

/** Starts a Reply to "Hello" and returns its iterator. */
function start(steps: readonly ScriptStep[], signal: AbortSignal) {
  return createScriptedAssistant(() => steps)
    .reply(hello, signal)
    [Symbol.asyncIterator]();
}

/** Records when a pending `next()` settles. */
function watch(next: Promise<IteratorResult<ReplyChunk>>) {
  const state = { settled: false };
  next.then(
    () => {
      state.settled = true;
    },
    () => {
      state.settled = true;
    },
  );
  return state;
}

const anHour = 3_600_000;

/** What `next()` gives once the stream has ended. */
const ended = { done: true, value: undefined };
const pause = 100;

describe("createScriptedAssistant timing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("waits the scripted time before saying more", async () => {
    const { signal, attached } = recordingSignal();
    const reply = start([{ say: "A" }, { wait: pause }, { say: "B" }], signal);
    await reply.next();
    await reply.next();
    await reply.next();

    const next = reply.next();
    const waiting = watch(next);
    await vi.advanceTimersByTimeAsync(pause - 1);
    expect(waiting.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    await expect(next).resolves.toStrictEqual({
      done: false,
      value: { type: "textDelta", text: "B" },
    });
    expect(attached.size).toBe(0);
  });

  it("has not started during a wait before its first text", async () => {
    const { signal } = recordingSignal();
    const reply = start([{ wait: pause }, { say: "Hi" }], signal);

    const next = reply.next();
    const waiting = watch(next);
    await vi.advanceTimersByTimeAsync(pause - 1);
    expect(waiting.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    await expect(next).resolves.toStrictEqual({
      done: false,
      value: { type: "started" },
    });
  });

  it("never starts during a hang before its first text", async () => {
    const { controller, signal } = recordingSignal();
    const reply = start([{ hang: true }, { say: "Hi" }], signal);

    const next = reply.next();
    const hanging = watch(next);
    await vi.advanceTimersByTimeAsync(anHour);
    expect(hanging.settled).toBe(false);
    controller.abort();

    await expect(next).resolves.toStrictEqual(ended);
  });

  it("ends the stream during a wait at once when the signal aborts, leaving nothing behind", async () => {
    const { controller, signal, attached } = recordingSignal();
    const reply = start([{ wait: anHour }, { say: "Late" }], signal);

    const next = reply.next();
    await vi.advanceTimersByTimeAsync(10);
    controller.abort();

    await expect(next).resolves.toStrictEqual(ended);
    expect(vi.getTimerCount()).toBe(0);
    expect(attached.size).toBe(0);
  });

  it("never finishes a hang until the signal aborts, then ends the stream", async () => {
    const { controller, signal, attached } = recordingSignal();
    const reply = start([{ say: "Thinking" }, { hang: true }], signal);
    await reply.next();
    await reply.next();
    await reply.next();

    const next = reply.next();
    const hanging = watch(next);
    await vi.advanceTimersByTimeAsync(anHour);
    expect(hanging.settled).toBe(false);
    controller.abort();

    await expect(next).resolves.toStrictEqual(ended);
    expect(vi.getTimerCount()).toBe(0);
    expect(attached.size).toBe(0);
  });

  it("ends a hang that starts after an abort landing as a wait ends", async () => {
    const { controller, signal, attached } = recordingSignal();
    const reply = start([{ wait: pause }, { hang: true }], signal);

    const next = reply.next();
    const pending = watch(next);
    vi.advanceTimersByTime(pause);
    controller.abort();
    await vi.advanceTimersByTimeAsync(1);

    expect(pending.settled).toBe(true);
    await expect(next).resolves.toStrictEqual(ended);
    expect(attached.size).toBe(0);
  });

  it("ends a wait that starts after an abort landing as a wait ends", async () => {
    const { controller, signal, attached } = recordingSignal();
    const reply = start(
      [{ wait: pause }, { wait: anHour }, { say: "Late" }],
      signal,
    );

    const next = reply.next();
    const pending = watch(next);
    vi.advanceTimersByTime(pause);
    controller.abort();
    await vi.advanceTimersByTimeAsync(1);

    expect(pending.settled).toBe(true);
    await expect(next).resolves.toStrictEqual(ended);
    expect(vi.getTimerCount()).toBe(0);
    expect(attached.size).toBe(0);
  });
});
