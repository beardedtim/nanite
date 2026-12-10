import { z } from "zod";
import type { Clock, IdGenerator } from "../system/ports";
import {
  type Conversation,
  isPartKind,
  type PartKind,
  type ReplyOutcome,
  type UserMessage,
} from "./conversation";
import type { ChatEvent } from "./events";
import type { AssistantApi, ReplyChunk } from "./ports";

const sendableTextSchema = z.string().trim().min(1);

const finishedChunk = Symbol("finished");

interface ReplyRef {
  readonly conversationId: string;
  readonly messageId: string;
}

/**
 * Lets the Assistant clean up its stream. Not awaited, since it may still be
 * busy with a `next()` that lost the race to an abort, and never throws.
 */
function closeQuietly(iterator: AsyncIterator<ReplyChunk>): void {
  try {
    iterator.return?.().catch(() => undefined);
  } catch {
    // Nothing more to do: the Reply has already ended.
  }
}

/**
 * The Assistant's stream, ending as soon as `signal` aborts, so a Stop is
 * prompt even when the Assistant ignores the signal. Nothing is read or
 * passed on once `signal` has aborted. The abort listener is removed when the
 * stream ends, fails or is closed.
 */
function untilAborted(
  stream: AsyncIterable<ReplyChunk>,
  signal: AbortSignal,
): AsyncIterable<ReplyChunk> {
  return {
    [Symbol.asyncIterator]: () => {
      const iterator = stream[Symbol.asyncIterator]();
      const done: IteratorReturnResult<undefined> = {
        done: true,
        value: undefined,
      };
      let ended = false;
      let onAbort: (() => void) | undefined;
      /** Ends the stream once: stops listening and lets the Assistant clean up. */
      function end(close: boolean): typeof done {
        if (!ended) {
          ended = true;
          if (onAbort !== undefined) {
            signal.removeEventListener("abort", onAbort);
          }
          if (close) {
            closeQuietly(iterator);
          }
        }
        return done;
      }
      const aborted = new Promise<typeof done>((resolve) => {
        onAbort = () => resolve(end(true));
        signal.addEventListener("abort", onAbort, { once: true });
      });
      return {
        next: () => {
          if (ended || signal.aborted) {
            return Promise.resolve(end(true));
          }
          const next = iterator.next();
          // If the abort wins the race, a later rejection must not go unhandled.
          next.catch(() => undefined);
          return Promise.race([next, aborted]).then(
            (result) => {
              if (signal.aborted) {
                return end(true);
              }
              if (result.done === true) {
                end(false);
              }
              return result;
            },
            (error: unknown) => {
              end(false);
              throw error;
            },
          );
        },
        return: () => Promise.resolve(end(true)),
      };
    },
  };
}

/**
 * Turns the Assistant's chunks into Part events, numbering the Parts. Keeps
 * events well formed: every Part started is finished, and text that arrives
 * with no Part open starts a text Part, so none is lost. A Part of an
 * unknown kind, and its deltas, are skipped.
 */
function partEvents(reply: ReplyRef) {
  let open: number | undefined;
  let count = 0;
  /** Inside a Part of a kind this version does not know: drop its deltas. */
  let skipping = false;

  function start(kind: PartKind): ChatEvent {
    open = count;
    count += 1;
    return { type: "partStarted", ...reply, index: open, kind };
  }

  function finish(): ChatEvent[] {
    if (open === undefined) {
      return [];
    }
    const index = open;
    open = undefined;
    return [{ type: "partFinished", ...reply, index }];
  }

  function from(chunk: Exclude<ReplyChunk, { type: "finished" }>): ChatEvent[] {
    switch (chunk.type) {
      case "partStarted":
        // A kind this version does not know is skipped without a number,
        // so the indices stay in step with the Parts the reducer holds.
        skipping = !isPartKind(chunk.kind);
        return skipping ? finish() : [...finish(), start(chunk.kind)];
      case "textDelta": {
        if (skipping) {
          return [];
        }
        const started = open === undefined ? [start("text")] : [];
        const index = open ?? count - 1;
        return [
          ...started,
          { type: "textDelta", ...reply, index, text: chunk.text },
        ];
      }
      case "partFinished":
        skipping = false;
        return finish();
      default:
        // A chunk this version does not know is skipped.
        chunk satisfies never;
        return [];
    }
  }

  return { from, finish };
}

function endEvent(reply: ReplyRef, outcome: ReplyOutcome): ChatEvent[] {
  switch (outcome.state) {
    case "finished":
      return [{ type: "replyFinished", ...reply }];
    case "stopped":
      return [{ type: "replyStopped", ...reply }];
    case "failed":
      return [{ type: "replyFailed", ...reply, error: outcome.error }];
    case "replying":
      return [];
    default:
      outcome satisfies never;
      return [];
  }
}

/** How the Assistant's stream ended, as far as `sendMessage` saw it. */
type Ending = typeof finishedChunk | "cutOff" | "threw";

/**
 * How the Reply ended. The abort is checked before a throw, so anything
 * thrown after a Stop still counts as Stopped.
 */
function outcomeOf(ending: Ending, aborted: boolean): ReplyOutcome {
  if (ending === finishedChunk) {
    return { state: "finished" };
  }
  if (aborted) {
    return { state: "stopped" };
  }
  if (ending === "threw") {
    return { state: "failed", error: replyFailedMessage };
  }
  return { state: "failed", error: replyCutOffMessage };
}

/** What the User sees when a Reply fails. The cause is never shown. */
export const replyFailedMessage =
  "The Assistant ran into a problem and could not finish its reply.";

/** What the User sees when the Assistant's stream ends without finishing. */
export const replyCutOffMessage =
  "The Assistant's reply was cut off before it finished.";

export interface SendMessageInput {
  /** The Conversation as the app holds it now. */
  readonly conversation: Conversation;
  /** Markdown, sent as typed. Blank text is not sent. */
  readonly text: string;
}

export interface SendMessagePorts {
  readonly assistant: AssistantApi;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  /** Aborting it Stops the Reply. The only way to Stop one. */
  readonly signal: AbortSignal;
}

/**
 * Sends the User's Message and streams the Assistant's Reply as events:
 * `messageSent`, `replyStarted`, then Part events, ending with exactly one of
 * `replyFinished`, `replyStopped` or `replyFailed`. Returns how the Reply
 * ended. The Assistant is given the whole Conversation, ending with the new
 * Message.
 *
 * Sends nothing and returns `undefined` when the text is blank, the
 * Conversation is Archived, or a Reply is already in progress.
 *
 * Aborting `signal` Stops the Reply, keeping what it said so far; if it is
 * already aborted, the Reply is Stopped before the Assistant is asked.
 * Whether a Reply was Stopped is decided by `signal` alone: anything the
 * Assistant throws after the abort (an `AbortError` or not) counts as
 * Stopped, and anything it throws before counts as failed, even an
 * `AbortError`, because the User did not ask to stop. A stream that ends
 * without its `finished` chunk counts as failed.
 *
 * Never throws once `replyStarted` is yielded. A throw, even one the caller
 * delivers with `throw()`, ends the Reply as Stopped if `signal` has aborted,
 * else as failed. A throw while the Reply's closing events are being yielded
 * changes nothing.
 *
 * Stop a Reply only through `signal`. Closing the generator with `return()`
 * abandons the Reply without an ending event, so it stays "replying" in state.
 *
 * Throws, before yielding anything, if the clock or ID ports fail.
 */
export async function* sendMessage(
  input: SendMessageInput,
  ports: SendMessagePorts,
): AsyncGenerator<ChatEvent, ReplyOutcome | undefined> {
  const { conversation, text } = input;
  if (
    !sendableTextSchema.safeParse(text).success ||
    conversation.lifecycle === "archived" ||
    conversation.status === "replying"
  ) {
    return undefined;
  }

  const conversationId = conversation.id;
  const message: UserMessage = {
    id: ports.ids.next(),
    role: "user",
    parts: [{ kind: "text", text }],
    createdAt: ports.clock.now(),
  };
  const reply: ReplyRef = { conversationId, messageId: ports.ids.next() };
  const createdAt = ports.clock.now();

  yield { type: "messageSent", conversationId, message };

  const parts = partEvents(reply);
  let ending: Ending = "cutOff";
  try {
    yield { type: "replyStarted", ...reply, createdAt };
    if (!ports.signal.aborted) {
      const stream = ports.assistant.reply(
        [...conversation.messages, message],
        ports.signal,
      );
      for await (const chunk of untilAborted(stream, ports.signal)) {
        if (chunk.type === "finished") {
          ending = finishedChunk;
          break;
        }
        yield* parts.from(chunk);
      }
    }
  } catch {
    ending = "threw";
  }

  const outcome = outcomeOf(ending, ports.signal.aborted);
  for (const event of [...parts.finish(), ...endEvent(reply, outcome)]) {
    try {
      yield event;
    } catch {
      // The Reply is already ending: a throw now changes nothing.
    }
  }
  return outcome;
}
