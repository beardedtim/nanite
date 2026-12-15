// The Reply request's envelope, as the API sends it, and the Reply chunks the
// service streams back. The Message shapes are the JSON of the web app's Chat
// model; a service imports no @nanite/* package, so they are written out here.
import { z } from "zod";
import { collectionsSchema } from "../collections";

/** `<namespace>:<verb>`, such as `search:start`. */
const featureCallName = /^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/u;

/** Any JSON value. */
type Json = z.infer<ReturnType<typeof z.json>>;

/** A Passage a Lookup returned: its Collection, ID and place. */
const lookupPassageSchema = z.object({
  collectionId: z.string(),
  id: z.string(),
  where: z.string(),
});

const partSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("text"), text: z.string() }),
  z.object({ kind: z.literal("thinking"), text: z.string() }),
  z.object({
    kind: z.literal("featureCall"),
    name: z.string().regex(featureCallName),
    args: z.record(z.string(), z.json()),
  }),
  /** One search or read of the library, as the service labelled it. */
  z.object({
    kind: z.literal("lookup"),
    label: z.string(),
    ok: z.boolean(),
    passages: z.array(lookupPassageSchema),
  }),
]);

const outcomeSchema = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("replying"),
    phase: z.enum(["waiting", "streaming"]),
  }),
  z.object({ state: z.literal("finished") }),
  z.object({ state: z.literal("stopped") }),
  z.object({ state: z.literal("failed"), error: z.string() }),
]);

const messageFields = {
  id: z.string().min(1),
  parts: z.array(partSchema),
  createdAt: z.iso.datetime(),
};

const userMessageSchema = z.object({
  ...messageFields,
  role: z.literal("user"),
});

const assistantMessageSchema = z.object({
  ...messageFields,
  role: z.literal("assistant"),
  outcome: outcomeSchema,
});

/** Why the Assistant could not reply. `detail` never holds a key or a raw model error. */
interface ReplyError {
  readonly kind: "unavailable";
  readonly detail: string;
}

/** `POST /v0/replies`: who asks, in which Conversation, with what. */
export const envelopeSchema = z
  .object({
    /** Set by the API from the verified token; the service trusts it. */
    userId: z.string().min(1),
    conversationId: z.string().min(1),
    /** The ID the app drew for the Assistant's Message. */
    replyId: z.string().min(1),
    /** The User's new Message. */
    message: userMessageSchema,
    /** The Message before it, as the User saw it; null in a new Conversation. */
    previous: z
      .discriminatedUnion("role", [userMessageSchema, assistantMessageSchema])
      .nullable(),
    /**
     * What Search can open, as the Manifest lists it. Left out (an older
     * API) it reads as none.
     */
    collections: collectionsSchema,
  })
  // The User's Message and the Reply are two Messages, so two IDs.
  .refine((envelope) => envelope.replyId !== envelope.message.id);

export type Envelope = z.infer<typeof envelopeSchema>;
export type Part = z.infer<typeof partSchema>;
export type Outcome = z.infer<typeof outcomeSchema>;
export type LookupPassage = z.infer<typeof lookupPassageSchema>;
/** The Part kinds that stream in: opened by `partStarted`, filled by `textDelta`s. */
export type StreamedPartKind = "text" | "thinking";

/** One NDJSON line of a Reply: the web app's `ReplyChunk`. */
export type ReplyChunk =
  | { readonly type: "started" }
  | { readonly type: "partStarted"; readonly kind: StreamedPartKind }
  | { readonly type: "textDelta"; readonly text: string }
  | { readonly type: "partFinished" }
  | {
      readonly type: "featureCall";
      readonly name: string;
      /** A JSON object the named call defines. */
      readonly args: Readonly<Record<string, Json>>;
    }
  /** One library call, whole, once it has returned: never streamed. */
  | {
      readonly type: "lookup";
      readonly label: string;
      readonly ok: boolean;
      readonly passages: readonly LookupPassage[];
    }
  | { readonly type: "finished" }
  | { readonly type: "failed"; readonly error: ReplyError };
