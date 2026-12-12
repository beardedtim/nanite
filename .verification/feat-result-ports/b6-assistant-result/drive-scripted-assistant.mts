// Drives the real scripted Assistant (packages/adapters/memory/scriptedAssistant.ts)
// and prints every chunk it streams, then how the stream ended.
// Run from the worktree root (Node 24 strips the types itself):
//   (cd packages/adapters && node ../../.verification/feat-result-ports/b6-assistant-result/drive-scripted-assistant.mts)
import {
  createScriptedAssistant,
  type ScriptStep,
} from "../../../packages/adapters/memory/scriptedAssistant.ts";

const hello = {
  id: "m-1",
  role: "user",
  parts: [{ kind: "text", text: "Hello" }],
  createdAt: "2026-12-12T10:00:00.000Z",
} as const;

/**
 * Plays `steps`, printing each chunk. `abortWhen` aborts the signal after the
 * chunk it matches, or after `abortAfterMs`.
 */
async function run(
  title: string,
  steps: readonly ScriptStep[],
  options: {
    abortWhen?: (chunk: { type: string }) => boolean;
    abortAfterMs?: number;
  } = {},
) {
  console.log(`\n## ${title}`);
  const controller = new AbortController();
  const timer =
    options.abortAfterMs === undefined
      ? undefined
      : setTimeout(() => {
          console.log(`  -- abort after ${options.abortAfterMs} ms`);
          controller.abort();
        }, options.abortAfterMs);
  const startedAt = Date.now();
  try {
    for await (const chunk of createScriptedAssistant(() => steps).reply(
      [hello],
      controller.signal,
    )) {
      console.log("  chunk:", JSON.stringify(chunk));
      if (options.abortWhen?.(chunk) === true) {
        console.log("  -- abort");
        controller.abort();
      }
    }
    console.log(
      `  ENDED: stream returned without rejecting (after ${Date.now() - startedAt} ms)`,
    );
  } catch (error) {
    console.log("  REJECTED:", error);
  } finally {
    clearTimeout(timer);
  }
}

await run("1. a fail step after some text", [
  { say: "Let me", chunkSize: 4 },
  { fail: "socket closed" },
  { say: "never said" },
]);

await run(
  "2. abort mid-stream, after the second delta",
  [{ say: "one two three", chunkSize: 4 }],
  { abortWhen: (chunk) => chunk.type === "textDelta" && chunk.text === "two " },
);

await run(
  "3. abort during a hang, after it said something",
  [{ say: "Thinking" }, { hang: true }, { say: "never said" }],
  { abortAfterMs: 200 },
);

await run(
  "4. abort during a long wait, before the Reply started",
  [{ wait: 60_000 }, { say: "never said" }],
  { abortAfterMs: 200 },
);

await run("5. an invalid script (a bug in the caller) still rejects", [
  { say: "Hi" },
  { say: "x", chunkSize: 0 },
]);
