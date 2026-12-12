// Plays real scripts through the scripted Assistant from `@nanite/adapters`'
// entry and prints every chunk with the time since the Reply was asked for.
//
// Run from the worktree (or feature branch) root:
//   pnpm --dir services/api exec tsx "$PWD/.verification/feat-reply-started/scripted-start/drive-script.mts"
//
// Exits 1 if any script's chunks differ from what the plan says.
import {
  createScriptedAssistant,
  echoScript,
  echoStartWaitMs,
  type ScriptStep,
} from "../../../packages/adapters/index.ts";
import type { Message } from "../../../packages/use-cases/index.ts";

let failures = 0;

const hello: Message = {
  id: "m-1",
  role: "user",
  parts: [{ kind: "text", text: "Hello big world" }],
  createdAt: "2026-12-12T10:00:00.000Z",
};

async function playScript(
  title: string,
  steps: readonly ScriptStep[],
  expected: readonly string[],
  options: { stopAfterMs?: number; echo?: boolean } = {},
) {
  console.log(`\n== ${title}`);
  console.log(
    `   script: ${JSON.stringify(options.echo === true ? echoScript([hello]) : steps)}`,
  );
  const controller = new AbortController();
  if (options.stopAfterMs !== undefined) {
    setTimeout(() => {
      console.log(`   ${ms()} (Stop: the signal aborts)`);
      controller.abort(new Error("stopped"));
    }, options.stopAfterMs);
  }
  const assistant = createScriptedAssistant(
    options.echo === true ? echoScript : () => steps,
  );
  const began = performance.now();
  const ms = () => `${String(Math.round(performance.now() - began)).padStart(4)} ms`;
  const seen: string[] = [];
  try {
    for await (const chunk of assistant.reply([hello], controller.signal)) {
      const shown = chunk.type === "textDelta" ? `textDelta ${JSON.stringify(chunk.text)}` : chunk.type;
      seen.push(shown);
      console.log(`   ${ms()}  ${shown}`);
    }
  } catch (error) {
    const shown = `threw: ${(error as Error).message.split("\n").join(" | ")}`;
    seen.push(shown.startsWith("threw: The Assistant's script is invalid") ? "threw: invalid script" : shown);
    console.log(`   ${ms()}  ${shown}`);
  }
  const ok = JSON.stringify(seen) === JSON.stringify(expected);
  if (!ok) {
    failures += 1;
    console.log(`   MISMATCH, expected: ${JSON.stringify(expected)}`);
  }
  console.log(`   ${ok ? "OK" : "FAIL"}`);
}

const said = (...words: string[]) => [
  "partStarted",
  ...words.map((word) => `textDelta ${JSON.stringify(word)}`),
  "partFinished",
  "finished",
];

await playScript(
  "1. Explicit start, then a pause, then text",
  [{ start: true }, { wait: 200 }, { say: "Hi" }],
  ["started", ...said("Hi")],
);
await playScript(
  "2. Implied start: no start step; started comes just before the first text",
  [{ say: "" }, { wait: 200 }, { say: "Hi" }],
  ["started", ...said("Hi")],
);
await playScript(
  "3. A leading wait: nothing at all for 200 ms, then started and the text",
  [{ wait: 200 }, { say: "Hi" }],
  ["started", ...said("Hi")],
);
await playScript(
  "4. A leading hang, Stopped after 200 ms: it never starts",
  [{ hang: true }, { say: "Hi" }],
  ["threw: stopped"],
  { stopAfterMs: 200 },
);
await playScript(
  "5. A script that says nothing: started just before finished",
  [{ wait: 100 }],
  ["started", "finished"],
);
await playScript(
  "6. Invalid: two starts. Fails before sending anything",
  [{ start: true }, { start: true }, { say: "Hi" }],
  ["threw: invalid script"],
);
await playScript(
  "7. Invalid: a start after text. Fails before sending anything",
  [{ say: "Hi" }, { start: true }],
  ["threw: invalid script"],
);
await playScript(
  `8. echoScript (what the web app uses): about ${echoStartWaitMs} ms before started, then the words`,
  [],
  ["started", ...said("Hello ", "big ", "world")],
  { echo: true },
);

console.log(failures === 0 ? "\nALL OK" : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
