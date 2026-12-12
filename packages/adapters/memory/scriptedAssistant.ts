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
]);

/**
 * The script rules a single step can't check: `start` comes at most once, and
 * never after a `say` that sends text.
 */
const scriptSchema = z.array(scriptStepSchema).superRefine((steps, context) => {
  let started = false;
  let said = false;
  for (const [index, step] of steps.entries()) {
    if ("say" in step && step.say !== "") {
      said = true;
    } else if ("start" in step) {
      if (started) {
        context.addIssue({
          code: "custom",
          message: "The Reply can start only once",
          path: [index],
        });
      } else if (said) {
        context.addIssue({
          code: "custom",
          message: "The Reply starts by itself when it first says something",
          path: [index],
        });
      }
      started = true;
    }
  }
});

/** The start of every word but the first: each word keeps its trailing space. */
const wordStart = /(?<=\s)(?=\S)/u;

/** Resolves after `ms`, or rejects with the abort reason. Leaves nothing behind. */
function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    // A listener added after the abort would never fire.
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort);
  });
}

/** Never resolves; rejects with the abort reason once `signal` aborts. */
function hangUntilAborted(signal: AbortSignal): Promise<never> {
  return new Promise<never>((_, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(signal.reason);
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
    throw new Error(
      `The Assistant's script is invalid:\n${z.prettifyError(parsed.error)}`,
      { cause: parsed.error },
    );
  }
  return parsed.data;
}

/** Whether the Reply has started, and whether its one text Part has. */
interface Reply {
  started: boolean;
  partOpen: boolean;
}

/** Yields a chunk, then ends at once if the consumer aborted meanwhile. */
function* emit(
  chunk: ReplyChunk,
  signal: AbortSignal,
): Generator<ReplyChunk, void> {
  yield chunk;
  signal.throwIfAborted();
}

/** Sends `started`, unless the Reply has already started. */
function* startReply(
  reply: Reply,
  signal: AbortSignal,
): Generator<ReplyChunk, void> {
  if (!reply.started) {
    reply.started = true;
    yield* emit({ type: "started" }, signal);
  }
}

async function* say(
  step: { readonly say: string; readonly chunkSize?: number | undefined },
  reply: Reply,
  signal: AbortSignal,
): AsyncGenerator<ReplyChunk, void> {
  for (const text of chunksOf(step.say, step.chunkSize)) {
    yield* startReply(reply, signal);
    if (!reply.partOpen) {
      reply.partOpen = true;
      yield* emit({ type: "partStarted", kind: "text" }, signal);
    }
    yield* emit({ type: "textDelta", text }, signal);
  }
}

async function* playStep(
  step: ScriptStep,
  reply: Reply,
  signal: AbortSignal,
): AsyncGenerator<ReplyChunk, void> {
  if ("say" in step) {
    yield* say(step, reply, signal);
  } else if ("start" in step) {
    yield* startReply(reply, signal);
  } else if ("wait" in step) {
    await sleep(step.wait, signal);
  } else if ("fail" in step) {
    throw new Error(step.fail);
  } else if ("hang" in step) {
    await hangUntilAborted(signal);
  } else {
    step satisfies never;
  }
}

async function* play(
  steps: readonly ScriptStep[],
  signal: AbortSignal,
): AsyncGenerator<ReplyChunk, void> {
  signal.throwIfAborted();
  const reply: Reply = { started: false, partOpen: false };
  for (const step of parseSteps(steps)) {
    yield* playStep(step, reply, signal);
  }
  if (reply.partOpen) {
    yield* emit({ type: "partFinished" }, signal);
  }
  yield* startReply(reply, signal);
  yield { type: "finished" };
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
 *   At most once, and never after a `say` that sends text. Left out, the
 *   Reply starts just before its first text, or just before `finished` when
 *   it says nothing; so a `wait` or `hang` before then is the Assistant not
 *   having started yet.
 * - `wait`: pause for this many milliseconds (at most 2^31 - 1).
 * - `fail`: throw an `Error` with this message, ending the Reply as failed.
 * - `hang`: never go on, until the signal aborts. For testing Stop.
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
 * else just before the first text said, or just before `finished` when it
 * says nothing. A Reply that fails or is aborted first never starts.
 *
 * Every `say` in a Reply streams into one text Part, even with `wait`s
 * between them, so text said in pieces reads as one Markdown text. The Part
 * starts with the first text said and finishes just before `finished`; a
 * Reply that says nothing has no Part.
 *
 * Aborting `signal` ends the stream promptly, even during a `wait` or a
 * `hang`: it rejects with `signal.reason`, as `fetch` does, and clears its
 * timer and listener. A `fail` leaves the Part open, as a dropped connection
 * would. An invalid script (a bad step, or a `start` twice or after text)
 * fails the Reply before anything is sent.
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
