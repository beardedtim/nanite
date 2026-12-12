import type { Message, ReplyChunk } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createScriptedAssistant, type Script } from "./scriptedAssistant";

const hello: Message = {
  id: "m-1",
  role: "user",
  parts: [{ kind: "text", text: "Hello" }],
  createdAt: "2026-12-09T10:00:00.000Z",
};

const scriptIsInvalid = /script is invalid/u;

/** Plays the script to its end, collecting chunks and any error thrown. */
async function play(script: Script, signal = new AbortController().signal) {
  const chunks: ReplyChunk[] = [];
  let error: unknown;
  try {
    for await (const chunk of createScriptedAssistant(script).reply(
      [hello],
      signal,
    )) {
      chunks.push(chunk);
    }
  } catch (thrown) {
    error = thrown;
  }
  return { chunks, error };
}

const started: ReplyChunk = { type: "started" };

function deltas(text: readonly string[]): ReplyChunk[] {
  return text.map((t) => ({ type: "textDelta", text: t }));
}

describe("createScriptedAssistant", () => {
  it("says its text in one text Part, then finishes", async () => {
    const { chunks, error } = await play(() => [{ say: "Hi **there**" }]);

    expect(error).toBeUndefined();
    expect(chunks).toStrictEqual([
      started,
      { type: "partStarted", kind: "text" },
      ...deltas(["Hi **there**"]),
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("splits text into deltas of chunkSize characters", async () => {
    const { chunks } = await play(() => [{ say: "Hello world", chunkSize: 3 }]);

    expect(chunks).toStrictEqual([
      started,
      { type: "partStarted", kind: "text" },
      ...deltas(["Hel", "lo ", "wor", "ld"]),
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("streams consecutive says into the same Part", async () => {
    const { chunks } = await play(() => [
      { say: "One " },
      { wait: 0 },
      { say: "two", chunkSize: 2 },
    ]);

    expect(chunks).toStrictEqual([
      started,
      { type: "partStarted", kind: "text" },
      ...deltas(["One ", "tw", "o"]),
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("starts just before finishing, with no Part, when it says nothing", async () => {
    await expect(play(() => [])).resolves.toStrictEqual({
      chunks: [started, { type: "finished" }],
      error: undefined,
    });
    await expect(play(() => [{ say: "" }])).resolves.toStrictEqual({
      chunks: [started, { type: "finished" }],
      error: undefined,
    });
  });

  it("gives the script the Conversation it is replying to", async () => {
    const seen: (readonly Message[])[] = [];

    await play((messages) => {
      seen.push(messages);
      return [];
    });

    expect(seen).toStrictEqual([[hello]]);
  });

  it("fails with the scripted message after what it said before", async () => {
    const { chunks, error } = await play(() => [
      { say: "Partial" },
      { fail: "service down" },
      { say: "never said" },
    ]);

    expect(chunks).toStrictEqual([
      started,
      { type: "partStarted", kind: "text" },
      ...deltas(["Partial"]),
    ]);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("service down");
  });

  it("fails before saying anything when a step is invalid", async () => {
    const { chunks, error } = await play(() => [
      { say: "Hello" },
      { say: "world", chunkSize: 0 },
    ]);

    expect(chunks).toStrictEqual([]);
    expect((error as Error).message).toMatch(scriptIsInvalid);
  });

  it("refuses a wait longer than a timer can last", async () => {
    const { chunks, error } = await play(() => [{ wait: 2_147_483_648 }]);

    expect(chunks).toStrictEqual([]);
    expect((error as Error).message).toMatch(scriptIsInvalid);
  });

  it("says nothing when the signal has already aborted", async () => {
    const controller = new AbortController();
    const reason = new Error("stopped before it began");
    controller.abort(reason);

    const { chunks, error } = await play(
      () => [{ say: "Hello" }],
      controller.signal,
    );

    expect(chunks).toStrictEqual([]);
    expect(error).toBe(reason);
  });

  it("stops between deltas once the signal aborts", async () => {
    const controller = new AbortController();
    const stream = createScriptedAssistant(() => [
      { say: "abc", chunkSize: 1 },
    ]).reply([hello], controller.signal);
    const iterator = stream[Symbol.asyncIterator]();

    await iterator.next();
    await iterator.next();
    await expect(iterator.next()).resolves.toStrictEqual({
      done: false,
      value: { type: "textDelta", text: "a" },
    });
    controller.abort();

    await expect(iterator.next()).rejects.toBe(controller.signal.reason);
    await expect(iterator.next()).resolves.toStrictEqual({
      done: true,
      value: undefined,
    });
  });
});

describe("createScriptedAssistant start", () => {
  it("starts where the script says, before anything else", async () => {
    const { chunks, error } = await play(() => [
      { start: true },
      { fail: "service down" },
    ]);

    expect(chunks).toStrictEqual([started]);
    expect((error as Error).message).toBe("service down");
  });

  it("starts once, then says its text", async () => {
    const { chunks } = await play(() => [
      { wait: 0 },
      { start: true },
      { wait: 0 },
      { say: "Hi" },
    ]);

    expect(chunks).toStrictEqual([
      started,
      { type: "partStarted", kind: "text" },
      ...deltas(["Hi"]),
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("starts just before finishing when it starts and says nothing", async () => {
    await expect(play(() => [{ start: true }])).resolves.toStrictEqual({
      chunks: [started, { type: "finished" }],
      error: undefined,
    });
  });

  it("does not start on a say with no text", async () => {
    const { chunks, error } = await play(() => [
      { say: "" },
      { fail: "service down" },
    ]);

    expect(chunks).toStrictEqual([]);
    expect((error as Error).message).toBe("service down");
  });

  it("never starts when it fails before saying anything", async () => {
    const { chunks, error } = await play(() => [
      { wait: 0 },
      { fail: "service down" },
    ]);

    expect(chunks).toStrictEqual([]);
    expect((error as Error).message).toBe("service down");
  });

  it("accepts a start after a say with no text", async () => {
    const { chunks, error } = await play(() => [
      { say: "" },
      { start: true },
      { say: "Hi" },
    ]);

    expect(error).toBeUndefined();
    expect(chunks).toStrictEqual([
      started,
      { type: "partStarted", kind: "text" },
      ...deltas(["Hi"]),
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("fails before sending anything when it starts twice", async () => {
    const { chunks, error } = await play(() => [
      { start: true },
      { start: true },
      { say: "Hi" },
    ]);

    expect(chunks).toStrictEqual([]);
    expect((error as Error).message).toMatch(scriptIsInvalid);
  });

  it("fails before sending anything when it starts after saying text", async () => {
    const { chunks, error } = await play(() => [
      { say: "Hi" },
      { start: true },
    ]);

    expect(chunks).toStrictEqual([]);
    expect((error as Error).message).toMatch(scriptIsInvalid);
  });
});
