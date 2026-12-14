import type { ReplyOutcome } from "./conversation";
import type { ChatEvent } from "./events";
import { partEvents, type ReplyRef } from "./partEvents";
import type { AssistantApi, ReplyChunk } from "./ports";
import type { PreparedMessage } from "./prepareMessage";

const finishedChunk = Symbol("finished");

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
 * Reports the start of the Reply once, on the Assistant's first chunk of any
 * kind; every later call yields nothing.
 */
function starting(reply: ReplyRef) {
  let started = false;
  return (): ChatEvent[] => {
    if (started) {
      return [];
    }
    started = true;
    return [{ type: "replyStarted", ...reply }];
  };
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

/**
 * How the Assistant's stream ended, as far as `sendMessage` saw it: with its
 * `finished` chunk, cut off, or failed (a `failed` chunk, or a throw).
 */
type Ending = typeof finishedChunk | "cutOff" | "failed";

/**
 * How the Reply ended. The abort is checked before a failure, so anything
 * thrown after a Stop still counts as Stopped.
 */
function outcomeOf(ending: Ending, aborted: boolean): ReplyOutcome {
  if (ending === finishedChunk) {
    return { state: "finished" };
  }
  if (aborted) {
    return { state: "stopped" };
  }
  if (ending === "failed") {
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

export interface SendMessagePorts {
  readonly assistant: AssistantApi;
  /** Aborting it Stops the Reply. The only way to Stop one. */
  readonly signal: AbortSignal;
}

/**
 * Sends a prepared Message and streams the Assistant's Reply as events:
 * `messageSent`, `replyRequested`, `replyStarted`, then Part events, ending
 * with exactly one of `replyFinished`, `replyStopped` or `replyFailed`.
 * Returns how the Reply ended.
 *
 * `replyRequested` comes before the Assistant is asked. `replyStarted` comes
 * once, on the Assistant's first chunk of any kind: its `started` chunk, or,
 * if it sends none, whatever comes first, apart from `failed`. Every later
 * `started` is ignored. A Reply that ends before any chunk (Stopped while
 * Waiting, the Assistant fails or throws, or the stream ends empty) has no
 * `replyStarted`.
 *
 * The Assistant is given a Reply request: the Conversation's ID, the Reply's
 * Message ID, the new Message and the Message before it, as stored.
 * `prepareMessage` decides whether a Message may be sent; this does not check
 * it again.
 *
 * The Assistant's `failed` chunk fails the Reply, keeping what it said so
 * far; its error is never shown to the User. A stream that ends with
 * neither `finished` nor `failed` was cut off, and fails with its own message.
 *
 * Aborting `signal` Stops the Reply, keeping what it said so far; if it is
 * already aborted, the Reply is Stopped before the Assistant is asked. The
 * Assistant's stream is cut short at the abort, so a Stop is prompt even when
 * the Assistant ignores it. Whether a Reply was Stopped is decided by
 * `signal` alone: anything the Assistant reports or throws after the abort
 * counts as Stopped.
 *
 * Never throws once `replyRequested` is yielded. An Assistant that throws or
 * rejects has a bug; the `catch` here is the safety net for it. A throw
 * before the abort counts as failed, even an `AbortError`, because the User
 * did not ask to stop. A throw, even one the caller delivers with `throw()`,
 * ends the Reply as Stopped if `signal` has aborted, else as failed. A throw
 * while the Reply's closing events are being yielded changes nothing. A
 * throw the caller delivers at `messageSent`, before any Reply exists, still
 * propagates.
 *
 * Stop a Reply only through `signal`. Closing the generator with `return()`
 * abandons the Reply without an ending event, so it stays "replying" in state.
 */
export async function* sendMessage(
  input: PreparedMessage,
  ports: SendMessagePorts,
): AsyncGenerator<ChatEvent, ReplyOutcome> {
  const { conversation, message } = input;
  const conversationId = conversation.id;
  const reply: ReplyRef = { conversationId, messageId: input.reply.messageId };

  yield { type: "messageSent", conversationId, message };

  const parts = partEvents(reply);
  let ending: Ending = "cutOff";
  try {
    yield {
      type: "replyRequested",
      ...reply,
      createdAt: input.reply.createdAt,
    };
    if (!ports.signal.aborted) {
      const stream = ports.assistant.reply(
        {
          conversationId,
          replyId: reply.messageId,
          message,
          previous: conversation.messages.at(-1),
        },
        ports.signal,
      );
      const start = starting(reply);
      for await (const chunk of untilAborted(stream, ports.signal)) {
        if (chunk.type === "failed") {
          // A failure is not the Assistant starting: no `replyStarted`.
          ending = "failed";
          break;
        }
        yield* start();
        if (chunk.type === "finished") {
          ending = finishedChunk;
          break;
        }
        yield* parts.from(chunk);
      }
    }
  } catch {
    // The safety net: the Assistant threw or rejected, which is a bug.
    ending = "failed";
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
