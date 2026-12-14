import { z } from "zod";

// Only the outer shape is checked here. The Assistant service checks the
// Messages in full, so their schemas live there and nowhere else.
const jsonObject = z.record(z.string(), z.json());

/**
 * A Reply request as `POST /v0/conversations/:conversationId/replies`
 * accepts it. Fields this version does not know are dropped.
 */
export const replyRequestSchema = z.object({
  /** The ID the app drew for the Assistant's Message. */
  replyId: z.string().min(1),
  /** The User's new Message. */
  message: jsonObject,
  /** The Message before it, as the User saw it, or `null` in a new Conversation. */
  previous: jsonObject.nullable(),
});

/** What the API sends the Assistant service: the Reply request, and who and where it is for. */
export type Envelope = z.infer<typeof replyRequestSchema> & {
  /** The signed-in User, read only from the verified token. */
  readonly userId: string;
  readonly conversationId: string;
};
