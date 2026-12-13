import type { AssistantApi, Message, ReplyChunk } from "@nanite/use-cases";
import { z } from "zod";

/** The longest `setTimeout` delay; beyond it, a timer fires at once. */
const longestWaitMs = 2_147_483_647;

/** See `ScriptStep`. */
const scriptStepSchema = z.union([
  z.strictObject({
    say: z.string(),
    chunkSize: z.int().positive().optional(),
  }),
  z.strictObject({ start: z.literal(true) }),
  z.strictObject({ wait: z.number().nonnegative().max(longestWaitMs) }),
  z.strictObject({ fail: z.string() }),
  z.strictObject({ hang: z.literal(true) }),
  z.strictObject({
    // Only a name and a plain object: `sendMessage` checks the rest, so tests
    // can script a malformed call for it to skip.
    call: z.strictObject({
      name: z.string().min(1),
      args: z.record(z.string(), z.unknown()).optional(),
    }),
  }),
]);

/**
 * The script rules a single step can't check: `start` comes at most once, and
 * never after a `say` that sends text or a `call`.
 */
const scriptSchema = z.array(scriptStepSchema).superRefine((steps, context) => {
  let started = false;
  let begun = false;
  for (const [index, step] of steps.entries()) {
    if (("say" in step && step.say !== "") || "call" in step) {
      begun = true;
    } else if ("start" in step) {
      if (started) {
        context.addIssue({
          code: "custom",
          message: "The Reply can start only once",
          path: [index],
        });
      } else if (begun) {
        context.addIssue({
          code: "custom",
          message:
            "The Reply starts by itself when it first says something or calls a feature",
          path: [index],
        });
      }
      started = true;
    }
  }
});

/** The start of every word but the first: each word keeps its trailing space. */
const wordStart = /(?<=\s)(?=\S)/u;

/** The User's words that ask `searchOrEchoScript` to search, in any case. */
const searchForPattern = /^search for\s+(?<query>.+)$/iu;

/** Resolves after `ms`, or at once when `signal` aborts. Leaves nothing behind. */
function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    // A listener added after the abort would never fire.
    if (signal.aborted) {
      resolve();
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      resolve();
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort);
  });
}

/** Resolves only once `signal` aborts. Leaves nothing behind. */
function hangUntilAborted(signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    };
    signal.addEventListener("abort", onAbort);
  });
}

function chunksOf(text: string, size: number | undefined): string[] {
  if (size === undefined || text.length <= size) {
    return text === "" ? [] : [text];
  }
  const chunks: string[] = [];
  for (let start = 0; start < text.length; start += size) {
    chunks.push(text.slice(start, start + size));
  }
  return chunks;
}

function parseSteps(steps: readonly ScriptStep[]): ScriptStep[] {
  const parsed = scriptSchema.safeParse(steps);
  if (!parsed.success) {
    // biome-ignore lint/plugin/no-adapter-throw: the script is the caller's own code, so an invalid one is a bug in it, not an Assistant outage.
    throw new Error(
      `The Assistant's script is invalid:\n${z.prettifyError(parsed.error)}`,
      { cause: parsed.error },
    );
  }
  return parsed.data;
}

/** Whether the Reply has started, and whether a text Part is open. */
interface Reply {
  started: boolean;
  partOpen: boolean;
}

/** Sends `started`, unless the Reply has already started. */
function* startReply(reply: Reply): Generator<ReplyChunk, void> {
  if (!reply.started) {
    reply.started = true;
    yield { type: "started" };
  }
}

function* say(
  step: { readonly say: string; readonly chunkSize?: number | undefined },
  reply: Reply,
): Generator<ReplyChunk, void> {
  for (const text of chunksOf(step.say, step.chunkSize)) {
    yield* startReply(reply);
    if (!reply.partOpen) {
      reply.partOpen = true;
      yield { type: "partStarted", kind: "text" };
    }
    yield { type: "textDelta", text };
  }
}

/** Closes the open text Part, if there is one. */
function* finishPart(reply: Reply): Generator<ReplyChunk, void> {
  if (reply.partOpen) {
    reply.partOpen = false;
    yield { type: "partFinished" };
  }
}

/** Sends the Feature Call whole, after closing the text Part before it. */
function* call(
  step: {
    readonly call: {
      readonly name: string;
      readonly args?: Readonly<Record<string, unknown>> | undefined;
    };
  },
  reply: Reply,
): Generator<ReplyChunk, void> {
  yield* finishPart(reply);
  yield* startReply(reply);
  yield {
    type: "featureCall",
    name: step.call.name,
    args: step.call.args ?? {},
  };
}

/** Plays one step. Returns whether it ended the Reply. */
async function* playStep(
  step: ScriptStep,
  reply: Reply,
  signal: AbortSignal,
): AsyncGenerator<ReplyChunk, boolean> {
  if ("say" in step) {
    yield* say(step, reply);
  } else if ("start" in step) {
    yield* startReply(reply);
  } else if ("wait" in step) {
    await sleep(step.wait, signal);
  } else if ("fail" in step) {
    yield {
      type: "failed",
      error: { kind: "unavailable", detail: step.fail },
    };
    return true;
  } else if ("hang" in step) {
    await hangUntilAborted(signal);
  } else if ("call" in step) {
    yield* call(step, reply);
  } else {
    step satisfies never;
  }
  return false;
}

/** Plays the script, from its first step to `finished` or `failed`. */
async function* playScript(
  steps: readonly ScriptStep[],
  signal: AbortSignal,
): AsyncGenerator<ReplyChunk, void> {
  const reply: Reply = { started: false, partOpen: false };
  for (const step of parseSteps(steps)) {
    if (yield* playStep(step, reply, signal)) {
      return;
    }
    if (signal.aborted) {
      return;
    }
  }
  yield* finishPart(reply);
  yield* startReply(reply);
  yield { type: "finished" };
}

/**
 * The script's chunks, ending the stream as soon as `signal` aborts: nothing
 * is sent after the abort, not even `partFinished` or `finished`.
 */
async function* play(
  steps: readonly ScriptStep[],
  signal: AbortSignal,
): AsyncGenerator<ReplyChunk, void> {
  if (signal.aborted) {
    return;
  }
  for await (const chunk of playScript(steps, signal)) {
    if (signal.aborted) {
      return;
    }
    yield chunk;
    if (signal.aborted) {
      return;
    }
  }
}

function lastUserText(messages: readonly Message[]): string {
  const last = messages.findLast((message) => message.role === "user");
  return (last?.parts ?? [])
    .flatMap((part) => (part.kind === "text" ? [part.text] : []))
    .join("\n\n");
}

/**
 * One step of a scripted Reply:
 *
 * - `say`: stream this Markdown text, `chunkSize` characters per delta (the
 *   whole text in one delta when left out). Empty text streams nothing.
 * - `start`: send `started`, saying the Assistant has accepted the request.
 *   At most once, and never after a `say` that sends text or a `call`. Left
 *   out, the Reply starts just before its first text or `call`, or just
 *   before `finished` when it does neither; so a `wait` or `hang` before then
 *   is the Assistant not having started yet.
 * - `wait`: pause for this many milliseconds (at most 2^31 - 1).
 * - `fail`: end the stream with a `failed` chunk, its error `unavailable`
 *   with this text as its detail. Nothing after it is played.
 * - `hang`: never go on, until the signal aborts. For testing Stop.
 * - `call`: send a Feature Call, whole, named `name` (`<namespace>:<verb>`)
 *   with `args` (`{}` when left out). It closes the text Part before it, so
 *   text said after it streams into a new one. Only a non-empty name and a
 *   plain object are checked here; a malformed call is sent as it is, for
 *   `sendMessage` to skip.
 */
export type ScriptStep = z.infer<typeof scriptStepSchema>;

/** What the scripted Assistant does, given the Conversation so far. */
export type Script = (messages: readonly Message[]) => readonly ScriptStep[];

/**
 * A fake Assistant that plays a script instead of asking a model. The web
 * app uses it with `echoScript`; tests script failures and Replies that never
 * finish.
 *
 * Every Reply starts with `started`: where the script's `start` step is, or
 * else just before the first text said or `call`, or just before `finished`
 * when it does neither. A Reply that fails or is aborted first never starts.
 *
 * The `say`s in a Reply stream into one text Part, even with `wait`s between
 * them, so text said in pieces reads as one Markdown text, until a `call`
 * closes it. The Part starts with the first text said and finishes just
 * before the next `call` or `finished`; text said after a `call` starts a new
 * Part. A Reply that says nothing has no text Part.
 *
 * Aborting `signal` ends the stream promptly, even during a `wait` or a
 * `hang`: it returns, with no `failed` chunk and no rejection, sends nothing
 * more, and clears its timer and listener. A `fail` leaves the Part open, as
 * a dropped connection would. An invalid script (a bad step, or a `start`
 * twice or after text or a `call`) is a bug in the caller: the stream rejects
 * before anything is sent, unless `signal` has already aborted, when it just
 * ends.
 */
export function createScriptedAssistant(script: Script): AssistantApi {
  return {
    reply: (messages, signal) => play(script(messages), signal),
  };
}

/** The pause between words in `echoScript`. */
export const echoWaitMs = 40;

/**
 * The pause before `echoScript` starts its Reply, so the app shows the Reply
 * waiting. Shorter than the Composer's guard against an early Stop.
 */
export const echoStartWaitMs = 300;

/**
 * Echoes the User's last Message back word by word: waits `startWaitMs`,
 * starts the Reply, then says each word, waiting `waitMs` between words. Each
 * word keeps the whitespace after it, so the echo is exact.
 */
export function echoScriptWith(waitMs: number, startWaitMs: number): Script {
  return (messages) => [
    { wait: startWaitMs },
    { start: true },
    ...lastUserText(messages)
      .split(wordStart)
      .flatMap((word, index): ScriptStep[] =>
        index === 0 ? [{ say: word }] : [{ wait: waitMs }, { say: word }],
      ),
  ];
}

/**
 * Echoes the User's last Message back word by word, `echoWaitMs` apart, after
 * waiting `echoStartWaitMs` to start.
 */
export const echoScript: Script = echoScriptWith(echoWaitMs, echoStartWaitMs);

/**
 * Launches Search when the User's last Message, trimmed, is `search for
 * <query>` in any case: waits `echoStartWaitMs`, says `Searching for
 * “<query>”.` and calls `search:start` with `{ query }`. Any other Message is
 * echoed, as `echoScript` does.
 */
export const searchOrEchoScript: Script = (messages) => {
  const query = searchForPattern.exec(lastUserText(messages).trim())?.groups
    ?.query;
  if (query === undefined) {
    return echoScript(messages);
  }
  return [
    { wait: echoStartWaitMs },
    { say: `Searching for “${query}”.` },
    // Adapters import only types from use-cases, so the name is written here.
    { call: { name: "search:start", args: { query } } },
  ];
};
