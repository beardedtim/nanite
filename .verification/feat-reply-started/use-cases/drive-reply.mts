// Drives the real `prepareMessage` + `sendMessage` + `chatReducer` from
// `@nanite/use-cases`' entry with small inline Assistants, and prints each
// event with the Reply's outcome after the reducer has folded it.
//
// Run from the repo root:
//   pnpm --dir services/api exec tsx "$PWD/.verification/feat-reply-started/use-cases/drive-reply.mts"
//
// Exits 1 if any scenario's events or phases differ from what the plan says.
import {
  type AssistantApi,
  type ChatState,
  chatReducer,
  conversationIn,
  emptyConversation,
  initialChatState,
  prepareMessage,
  type ReplyChunk,
  sendMessage,
} from "../../../packages/use-cases/index.ts";

const conversationId = "c-1";
let failures = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * An Assistant that waits `startMs`, then streams `chunks`, printing a line
 * just before it sends `started`.
 */
function assistantSaying(startMs: number, ...chunks: ReplyChunk[]) {
  const assistant: AssistantApi = {
    async *reply() {
      await sleep(startMs);
      for (const chunk of chunks) {
        if (chunk.type === "started") {
          console.log("   (the Assistant sends started)");
        }
        yield chunk;
      }
    },
  };
  return assistant;
}

/**
 * An Assistant that never starts: once asked, it prints a line, resolves
 * `asked`, and ends only when the signal aborts.
 */
function silentAssistant() {
  let markAsked: () => void = () => undefined;
  const asked = new Promise<void>((resolve) => {
    markAsked = resolve;
  });
  const assistant: AssistantApi = {
    async *reply(_, signal) {
      console.log("   (the Assistant has been asked)");
      markAsked();
      await new Promise<void>((resolve) =>
        signal.addEventListener("abort", () => resolve(), { once: true }),
      );
    },
  };
  return { assistant, asked };
}

function describeReply(state: ChatState): string {
  const reply = conversationIn(state, conversationId).messages.at(-1);
  if (reply?.role !== "assistant") {
    return "(no Reply yet)";
  }
  const { outcome } = reply;
  const text = reply.parts.map((part) => part.text).join("|");
  const how =
    outcome.state === "replying"
      ? `replying/${outcome.phase}`
      : outcome.state === "failed"
        ? `failed: ${outcome.error}`
        : outcome.state;
  return `Reply ${how}, text ${JSON.stringify(text)}`;
}

async function run(
  title: string,
  assistant: AssistantApi,
  expected: { events: string[]; phases: string[] },
  /** Press Stop once this resolves, without waiting for the next event. */
  stopWhen?: Promise<void>,
) {
  console.log(`\n== ${title}`);
  const prepared = prepareMessage(
    { conversation: emptyConversation(conversationId), text: "Hello" },
    {
      clock: { now: () => new Date().toISOString() },
      ids: { next: (() => { let n = 0; return () => `m-${++n}`; })() },
    },
  );
  if (!prepared.accepted) {
    throw new Error(`Refused: ${prepared.refusal}`);
  }
  const controller = new AbortController();
  stopWhen?.then(() => {
    console.log("   (the User presses Stop)");
    controller.abort();
  });
  let state = initialChatState;
  const types: string[] = [];
  const phases: string[] = [];
  for await (const event of sendMessage(prepared.prepared, {
    assistant,
    signal: controller.signal,
  })) {
    state = chatReducer(state, event);
    types.push(event.type);
    const reply = conversationIn(state, conversationId).messages.at(-1);
    if (reply?.role === "assistant" && reply.outcome.state === "replying") {
      if (phases.at(-1) !== reply.outcome.phase) {
        phases.push(reply.outcome.phase);
      }
    }
    console.log(`${event.type.padEnd(15)} -> ${describeReply(state)}`);
  }
  const eventsOk = JSON.stringify(types) === JSON.stringify(expected.events);
  const phasesOk = JSON.stringify(phases) === JSON.stringify(expected.phases);
  console.log(`events: ${types.join(" → ")}`);
  console.log(`phases: ${phases.join(" → ") || "(none)"}`);
  console.log(
    `replyStarted yielded ${types.filter((t) => t === "replyStarted").length} time(s)`,
  );
  console.log(eventsOk && phasesOk ? "OK" : "MISMATCH");
  if (!(eventsOk && phasesOk)) {
    failures += 1;
    console.log(`expected events: ${expected.events.join(" → ")}`);
    console.log(`expected phases: ${expected.phases.join(" → ")}`);
  }
}

await run(
  "1. The Assistant sends `started` after 200 ms, then text",
  assistantSaying(
    200,
    { type: "started" },
    { type: "partStarted", kind: "text" },
    { type: "textDelta", text: "Hi " },
    { type: "textDelta", text: "there" },
    { type: "partFinished" },
    { type: "finished" },
  ),
  {
    events: [
      "messageSent",
      "replyRequested",
      "replyStarted",
      "partStarted",
      "textDelta",
      "textDelta",
      "partFinished",
      "replyFinished",
    ],
    phases: ["waiting", "streaming"],
  },
);

await run(
  "2. The Assistant sends no `started`: the first text starts the Reply; a late `started` is ignored",
  assistantSaying(
    50,
    { type: "textDelta", text: "Loose" },
    { type: "started" },
    { type: "finished" },
  ),
  {
    events: [
      "messageSent",
      "replyRequested",
      "replyStarted",
      "partStarted",
      "textDelta",
      "partFinished",
      "replyFinished",
    ],
    phases: ["waiting", "streaming"],
  },
);

const silent = silentAssistant();
await run(
  "3. The User presses Stop while the Reply is Waiting, after the Assistant has been asked",
  silent.assistant,
  {
    events: ["messageSent", "replyRequested", "replyStopped"],
    phases: ["waiting"],
  },
  silent.asked,
);

console.log(failures === 0 ? "\nALL OK" : `\n${failures} scenario(s) failed`);
process.exit(failures === 0 ? 0 : 1);
