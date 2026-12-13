import type { Message, StreamedPartKind } from "./conversation";

/**
 * What the Assistant streams back while it replies. `started` says the
 * Assistant has accepted the request; send it once, before any other chunk.
 * It is optional: the Reply starts on whichever chunk comes first. A Part
 * opens with `partStarted`, fills with deltas and closes with `partFinished`;
 * a Feature Call arrives whole, as one `featureCall` chunk, and closes any
 * Part still open. The Reply ends with `finished`. An expected failure is a
 * final `failed` item, with nothing after it. A stream that ends without
 * `finished` or `failed` was cut off.
 */
export type ReplyChunk =
  | { readonly type: "started" }
  | { readonly type: "partStarted"; readonly kind: StreamedPartKind }
  | { readonly type: "textDelta"; readonly text: string }
  | { readonly type: "partFinished" }
  | {
      readonly type: "featureCall";
      /** `<namespace>:<verb>`, such as `search:start`. */
      readonly name: string;
      /** A JSON object the named call defines. */
      readonly args: Readonly<Record<string, unknown>>;
    }
  | { readonly type: "finished" }
  | { readonly type: "failed"; readonly error: AssistantError };

/**
 * Why the Assistant could not reply. `unavailable`: the Assistant could not
 * be reached, or broke off. `detail` is for logs, never for the User.
 */
export interface AssistantError {
  readonly kind: "unavailable";
  readonly detail: string;
}

/**
 * The Assistant service. Provider-neutral: it knows nothing of Conversations,
 * IDs or events. `messages` is the whole Conversation, ending with the User's
 * new Message.
 *
 * An expected failure (the Assistant is down, the connection drops) is a
 * final `failed` chunk; the stream never rejects for one. When `signal`
 * aborts, the stream should end promptly by returning, with no `failed`
 * chunk and no rejection: a Stop is not a failure. A stream that throws or
 * rejects is a bug.
 */
export interface AssistantApi {
  readonly reply: (
    messages: readonly Message[],
    signal: AbortSignal,
  ) => AsyncIterable<ReplyChunk>;
}
