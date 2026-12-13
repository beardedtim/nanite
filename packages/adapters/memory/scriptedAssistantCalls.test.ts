import type { Message, ReplyChunk } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import {
  createScriptedAssistant,
  type Script,
  type ScriptStep,
} from "./scriptedAssistant";

const hello: Message = {
  id: "m-1",
  role: "user",
  parts: [{ kind: "text", text: "Hello" }],
  createdAt: "2026-12-09T10:00:00.000Z",
};

const scriptIsInvalid = /script is invalid/u;

/** Plays the script to its end, collecting chunks and any error thrown. */
async function play(script: Script) {
  const chunks: ReplyChunk[] = [];
  let error: unknown;
  try {
    for await (const chunk of createScriptedAssistant(script).reply(
      [hello],
      new AbortController().signal,
    )) {
      chunks.push(chunk);
    }
  } catch (thrown) {
    error = thrown;
  }
  return { chunks, error };
}

const started: ReplyChunk = { type: "started" };

const searchStart: ScriptStep = {
  call: { name: "search:start", args: { query: "grace" } },
};

const searchStartChunk: ReplyChunk = {
  type: "featureCall",
  name: "search:start",
  args: { query: "grace" },
};

describe("createScriptedAssistant call", () => {
  it("starts the Reply and sends the Feature Call whole when it comes first", async () => {
    const { chunks, error } = await play(() => [searchStart]);

    expect(error).toBeUndefined();
    expect(chunks).toStrictEqual([
      started,
      searchStartChunk,
      { type: "finished" },
    ]);
  });

  it("sends empty args when the step leaves them out", async () => {
    const { chunks } = await play(() => [{ call: { name: "search:start" } }]);

    expect(chunks).toStrictEqual([
      started,
      { type: "featureCall", name: "search:start", args: {} },
      { type: "finished" },
    ]);
  });

  it("closes the text Part before it, and streams text after it into a new Part", async () => {
    const { chunks } = await play(() => [
      { say: "Searching." },
      searchStart,
      { say: "Here " },
      { say: "it is." },
    ]);

    expect(chunks).toStrictEqual([
      started,
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Searching." },
      { type: "partFinished" },
      searchStartChunk,
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Here " },
      { type: "textDelta", text: "it is." },
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("sends calls one after another, after an explicit start", async () => {
    const { chunks } = await play(() => [
      { start: true },
      searchStart,
      { call: { name: "notes:open", args: { id: "n-1" } } },
    ]);

    expect(chunks).toStrictEqual([
      started,
      searchStartChunk,
      { type: "featureCall", name: "notes:open", args: { id: "n-1" } },
      { type: "finished" },
    ]);
  });

  it("sends a malformed name as it is, for sendMessage to skip", async () => {
    const { chunks } = await play(() => [
      { call: { name: "Not A Name", args: {} } },
    ]);

    expect(chunks).toStrictEqual([
      started,
      { type: "featureCall", name: "Not A Name", args: {} },
      { type: "finished" },
    ]);
  });

  it.each<[string, unknown]>([
    ["an empty name", { call: { name: "", args: {} } }],
    ["no name", { call: { args: {} } }],
    ["args that are an array", { call: { name: "search:start", args: [] } }],
    ["args that are a string", { call: { name: "search:start", args: "x" } }],
    [
      "a key it does not know",
      { call: { name: "search:start", args: {}, extra: true } },
    ],
  ])("fails before sending anything when a call has %s", async (_, step) => {
    const { chunks, error } = await play(() => [
      { say: "Hello" },
      step as ScriptStep,
    ]);

    expect(chunks).toStrictEqual([]);
    expect((error as Error).message).toMatch(scriptIsInvalid);
  });

  it("fails before sending anything when it starts after a call", async () => {
    const { chunks, error } = await play(() => [searchStart, { start: true }]);

    expect(chunks).toStrictEqual([]);
    expect((error as Error).message).toMatch(scriptIsInvalid);
  });
});
