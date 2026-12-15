import { z } from "zod";

/**
 * The Chat model. Every type is inferred from its schema so the two cannot
 * drift. Timestamps are UTC ISO 8601 strings, so a Conversation is plain JSON.
 */

/**
 * Every Part kind that streams in, opened by `partStarted`; the `Record` type
 * fails to compile when one is missing.
 */
const streamedPartKinds: Readonly<Record<StreamedPartKind, true>> = {
  text: true,
  thinking: true,
};

/**
 * A Feature Call's name: `<namespace>:<verb>`, such as `search:start`. The
 * namespace names the feature, the verb what it should do.
 */
const featureCallNamePattern = /^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/u;

/**
 * A Part of the Assistant's Thinking: what it reasoned before, or between,
 * what it says. Plain text, shown apart from the Reply's text and grouped
 * with the Thinking next to it.
 */
const thinkingPartSchema = z
  .object({ kind: z.literal("thinking"), text: z.string() })
  .readonly();

/**
 * A Passage a Lookup returned: its Collection, its ID there, and where it
 * sits in its work, such as `Confessions › Book I › Chapter 1`.
 */
const lookupPassageSchema = z
  .object({ collectionId: z.string(), id: z.string(), where: z.string() })
  .readonly();

/** A Part of Markdown text. */
export const textPartSchema = z
  .object({ kind: z.literal("text"), text: z.string() })
  .readonly();

/**
 * A Part asking the app to bring one of its features into the Workspace.
 * `args` is a JSON object that the named call defines; the domain of the
 * feature that owns the namespace checks it, ignoring keys it does not know.
 * It arrives whole, never streamed.
 */
export const featureCallPartSchema = z
  .object({
    kind: z.literal("featureCall"),
    name: z.string().regex(featureCallNamePattern),
    args: z.record(z.string(), z.json()).readonly(),
  })
  .readonly();

/**
 * A Lookup: a Tool Call in which the Assistant searched or read the library.
 * The Assistant service writes `label`, one line saying what it did, such as
 * `Searched “grace” in Writings: 214 matches`; the app only shows it. `ok` is
 * false when the Lookup failed. `passages` holds what it returned, and is
 * empty for a Lookup that returns none. It arrives whole, never streamed.
 */
export const lookupPartSchema = z
  .object({
    kind: z.literal("lookup"),
    label: z.string(),
    ok: z.boolean(),
    passages: z.array(lookupPassageSchema).readonly(),
  })
  .readonly();

/**
 * One piece of a Message. A union on `kind` so new kinds slot in; every
 * switch on `kind` must stay exhaustive.
 */
export const partSchema = z.discriminatedUnion("kind", [
  textPartSchema,
  thinkingPartSchema,
  featureCallPartSchema,
  lookupPartSchema,
]);

export type TextPart = z.infer<typeof textPartSchema>;
export type ThinkingPart = z.infer<typeof thinkingPartSchema>;
export type FeatureCallPart = z.infer<typeof featureCallPartSchema>;
export type LookupPassage = z.infer<typeof lookupPassageSchema>;
export type LookupPart = z.infer<typeof lookupPartSchema>;
export type Part = z.infer<typeof partSchema>;
export type PartKind = Part["kind"];
/**
 * The Part kinds that stream in: opened by `partStarted`, filled by
 * `textDelta`s.
 */
export type StreamedPartKind = TextPart["kind"] | ThinkingPart["kind"];

/**
 * The two phases of a Reply in progress: Waiting for the Assistant to start,
 * then Streaming once it has.
 */
export const replyPhaseSchema = z.enum(["waiting", "streaming"]);

export type ReplyPhase = z.infer<typeof replyPhaseSchema>;

/** How a Reply stands: still going (and in which phase), or how it ended. */
export const replyOutcomeSchema = z.discriminatedUnion("state", [
  z
    .object({ state: z.literal("replying"), phase: replyPhaseSchema })
    .readonly(),
  z.object({ state: z.literal("finished") }).readonly(),
  z.object({ state: z.literal("stopped") }).readonly(),
  z.object({ state: z.literal("failed"), error: z.string() }).readonly(),
]);

export type ReplyOutcome = z.infer<typeof replyOutcomeSchema>;

export const userMessageSchema = z
  .object({
    id: z.string().min(1),
    role: z.literal("user"),
    parts: z.array(partSchema).readonly(),
    createdAt: z.iso.datetime(),
  })
  .readonly();

/**
 * The Assistant's Message. It is a Reply in progress while `outcome` is
 * `replying`: Waiting from `replyRequested`, Streaming from `replyStarted`
 * (or its first Part event).
 */
export const assistantMessageSchema = userMessageSchema
  .unwrap()
  .extend({ role: z.literal("assistant"), outcome: replyOutcomeSchema })
  .readonly();

export const messageSchema = z.discriminatedUnion("role", [
  userMessageSchema,
  assistantMessageSchema,
]);

export type UserMessage = z.infer<typeof userMessageSchema>;
export type AssistantMessage = z.infer<typeof assistantMessageSchema>;
export type Message = z.infer<typeof messageSchema>;
export type Role = Message["role"];

/**
 * `status` is whether a Reply is in progress (one at a time); `lifecycle` is
 * whether the Conversation is Archived. They change independently.
 */
export const conversationSchema = z
  .object({
    id: z.string().min(1),
    messages: z.array(messageSchema).readonly(),
    status: z.enum(["idle", "replying"]),
    lifecycle: z.enum(["active", "archived"]),
  })
  .readonly();

export type Conversation = z.infer<typeof conversationSchema>;
export type ConversationStatus = Conversation["status"];
export type ConversationLifecycle = Conversation["lifecycle"];

/** A Conversation nothing has happened in yet: empty, active and idle. */
export function emptyConversation(id: string): Conversation {
  return { id, messages: [], status: "idle", lifecycle: "active" };
}

/**
 * Whether `kind` is a Part kind this version knows to stream in (it may come
 * off the wire). A Feature Call or a Lookup is a Part, but it never streams.
 */
export function isStreamedPartKind(kind: string): kind is StreamedPartKind {
  return Object.hasOwn(streamedPartKinds, kind);
}
