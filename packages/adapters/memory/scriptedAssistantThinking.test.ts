import type { ReplyChunk } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createScriptedAssistant, type Script } from "./scriptedAssistant";
import { hello } from "./testRequests";

const scriptIsInvalid = /script is invalid/u;

/** Plays the script to its end, collecting chunks and any error thrown. */
async function play(script: Script) {
  const chunks: ReplyChunk[] = [];
  let error: unknown;
  try {
    for await (const chunk of createScriptedAssistant(script).reply(
      hello,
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

function deltas(text: readonly string[]): ReplyChunk[] {
  return text.map((t) => ({ type: "textDelta", text: t }));
}

describe("createScriptedAssistant: Thinking", () => {
  it("thinks in a Thinking Part, closed before the text said after it", async () => {
    const { chunks, error } = await play(() => [
      { think: "Weigh", chunkSize: 3 },
      { think: "ing" },
      { say: "Grace" },
    ]);

    expect(error).toBeUndefined();
    expect(chunks).toStrictEqual([
      started,
      { type: "partStarted", kind: "thinking" },
      ...deltas(["Wei", "gh", "ing"]),
      { type: "partFinished" },
      { type: "partStarted", kind: "text" },
      ...deltas(["Grace"]),
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("fails before sending anything when it starts after thinking", async () => {
    const { chunks, error } = await play(() => [
      { think: "Hmm" },
      { start: true },
    ]);

    expect(chunks).toStrictEqual([]);
    expect((error as Error).message).toMatch(scriptIsInvalid);
  });
});
