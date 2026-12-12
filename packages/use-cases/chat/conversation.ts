import { z } from "zod";

/**
 * The Chat model. Every type is inferred from its schema so the two cannot
 * drift. Timestamps are UTC ISO 8601 strings, so a Conversation is plain JSON.
 */

/** Every Part kind; the `Record` type fails to compile when one is missing. */
const partKinds: Readonly<Record<PartKind, true>> = { text: true };

/** A Part of Markdown text. */
export const textPartSchema = z
  .object({ kind: z.literal("text"), text: z.string() })
  .readonly();

/**
 * One piece of a Message. A union on `kind` so new kinds (Tool Calls,
 * Feature Calls) slot in; every switch on `kind` must stay exhaustive.
 */
export const partSchema = z.discriminatedUnion("kind", [textPartSchema]);

export type TextPart = z.infer<typeof textPartSchema>;
export type Part = z.infer<typeof partSchema>;
export type PartKind = Part["kind"];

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

/** Whether `kind` is a Part kind this version knows (it may come off the wire). */
export function isPartKind(kind: string): kind is PartKind {
  return Object.hasOwn(partKinds, kind);
}
