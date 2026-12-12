import type { Message, ReplyChunk } from "@nanite/use-cases";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createScriptedAssistant,
  echoScript,
  echoScriptWith,
  echoStartWaitMs,
  echoWaitMs,
} from "./scriptedAssistant";

const createdAt = "2026-12-09T10:00:00.000Z";

function userSays(id: string, text: string): Message {
  return { id, role: "user", parts: [{ kind: "text", text }], createdAt };
}

const conversation: Message[] = [
  userSays("m-1", "First question"),
  {
    id: "m-2",
    role: "assistant",
    parts: [{ kind: "text", text: "First answer" }],
    createdAt,
    outcome: { state: "finished" },
  },
  userSays("m-3", "Hello  **big**\nworld"),
];

/** Whether `next` settles after fake time runs `ms - 1`, and after `ms`. */
async function settlesAfter(
  next: Promise<IteratorResult<ReplyChunk>>,
  ms: number,
) {
  let settled = false;
  const settle = () => {
    settled = true;
  };
  next.then(settle, settle);
  await vi.advanceTimersByTimeAsync(ms - 1);
  const early = settled;
  await vi.advanceTimersByTimeAsync(1);
  return { early, onTime: settled };
}

/** Pulls every chunk, letting fake time run `ms` before each. */
async function pullAll(
  iterator: AsyncIterator<ReplyChunk>,
  ms: number,
  chunks: ReplyChunk[] = [],
): Promise<ReplyChunk[]> {
  const next = iterator.next();
  await vi.advanceTimersByTimeAsync(ms);
  const step = await next;
  if (step.done === true) {
    return chunks;
  }
  chunks.push(step.value);
  return pullAll(iterator, ms, chunks);
}

describe("echoScript", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("streams the User's last Message back word by word", async () => {
    const reply = createScriptedAssistant(echoScriptWith(10, 10))
      .reply(conversation, new AbortController().signal)
      [Symbol.asyncIterator]();

    const chunks = await pullAll(reply, 10);

    expect(chunks).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Hello  " },
      { type: "textDelta", text: "**big**\n" },
      { type: "textDelta", text: "world" },
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("waits before it starts", async () => {
    const reply = createScriptedAssistant(echoScript)
      .reply(conversation, new AbortController().signal)
      [Symbol.asyncIterator]();

    const next = reply.next();

    await expect(settlesAfter(next, echoStartWaitMs)).resolves.toStrictEqual({
      early: false,
      onTime: true,
    });
    await expect(next).resolves.toStrictEqual({
      done: false,
      value: { type: "started" },
    });
  });

  it("waits between words", async () => {
    const reply = createScriptedAssistant(echoScript)
      .reply(conversation, new AbortController().signal)
      [Symbol.asyncIterator]();
    const first = reply.next();
    await vi.advanceTimersByTimeAsync(echoStartWaitMs);
    await first;
    await reply.next();
    await reply.next();

    const next = reply.next();

    await expect(settlesAfter(next, echoWaitMs)).resolves.toStrictEqual({
      early: false,
      onTime: true,
    });
    await expect(next).resolves.toStrictEqual({
      done: false,
      value: { type: "textDelta", text: "**big**\n" },
    });
  });
});
