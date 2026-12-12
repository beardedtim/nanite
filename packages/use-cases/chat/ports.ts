import type { Message, PartKind } from "./conversation";

/**
 * What the Assistant streams back while it replies. `started` says the
 * Assistant has accepted the request; send it once, before any other chunk.
 * It is optional: the Reply starts on whichever chunk comes first. A Part
 * opens with `partStarted`, fills with deltas and closes with `partFinished`;
 * the Reply ends with `finished`. A stream that ends without `finished` was
 * cut off.
 */
export type ReplyChunk =
  | { readonly type: "started" }
  | { readonly type: "partStarted"; readonly kind: PartKind }
  | { readonly type: "textDelta"; readonly text: string }
  | { readonly type: "partFinished" }
  | { readonly type: "finished" };

/**
 * The Assistant service. Provider-neutral: it knows nothing of Conversations,
 * IDs or events. `messages` is the whole Conversation, ending with the User's
 * new Message. It should end the stream promptly when `signal` aborts; a
 * failure is a thrown error or a rejected iteration.
 */
export interface AssistantApi {
  readonly reply: (
    messages: readonly Message[],
    signal: AbortSignal,
  ) => AsyncIterable<ReplyChunk>;
}
