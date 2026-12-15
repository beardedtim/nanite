import type {
  LookupPart,
  Message,
  StreamedPartKind,
  UserMessage,
} from "./conversation";

/**
 * What the Assistant streams back while it replies. `started` says the
 * Assistant has accepted the request; send it once, before any other chunk.
 * It is optional: the Reply starts on whichever chunk comes first. A Part
 * opens with `partStarted`, fills with `textDelta`s and closes with
 * `partFinished`; a `thinking` Part fills the same way as a `text` one;
 * a Feature Call arrives whole, as one `featureCall` chunk, and so does a
 * Lookup, as one `lookup` chunk once its Tool Call has returned; either
 * closes any Part still open. The Reply ends with `finished`. An expected
 * failure is a final `failed` item, with nothing after it. A stream that ends
 * without `finished` or `failed` was cut off.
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
  | {
      readonly type: "lookup";
      /** What the Lookup did, in one line the Assistant service writes. */
      readonly label: LookupPart["label"];
      /** False when the Lookup failed. */
      readonly ok: LookupPart["ok"];
      /** The Passages it returned; empty when it returned none. */
      readonly passages: LookupPart["passages"];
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
 * What the app sends the Assistant to ask for a Reply. The Assistant owns the
 * Conversation's history, so the app sends only the User's new Message and
 * the one before it, as the User saw it.
 */
export interface ReplyRequest {
  readonly conversationId: string;
  /** The ID the app drew for the Assistant's Message. */
  readonly replyId: string;
  /** The User's new Message. */
  readonly message: UserMessage;
  /**
   * The Message before it, as the User saw it (a Stopped Reply keeps only
   * what was shown); undefined in a new Conversation.
   */
  readonly previous: Message | undefined;
}

/**
 * The Assistant service. It owns each Conversation's history, so the app
 * asks for a Reply with a `ReplyRequest`, never the whole Conversation, and
 * the Assistant streams the Reply back.
 *
 * An expected failure (the Assistant is down, the connection drops) is a
 * final `failed` chunk; the stream never rejects for one. When `signal`
 * aborts, the stream should end promptly by returning, with no `failed`
 * chunk and no rejection: a Stop is not a failure. A stream that throws or
 * rejects is a bug.
 */
export interface AssistantApi {
  readonly reply: (
    request: ReplyRequest,
    signal: AbortSignal,
  ) => AsyncIterable<ReplyChunk>;
}
