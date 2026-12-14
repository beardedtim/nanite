import type { Message, ReplyRequest, UserMessage } from "@nanite/use-cases";

/** Test support for the scripted Assistant: Reply requests to play. */

const createdAt = "2026-12-09T10:00:00.000Z";

/** A User's Message saying `text`. */
export function userSays(id: string, text: string): UserMessage {
  return { id, role: "user", parts: [{ kind: "text", text }], createdAt };
}

/** A Reply request for the User's new Message `text`, after `previous`. */
export function asking(text: string, previous?: Message): ReplyRequest {
  return {
    conversationId: "c-1",
    replyId: "m-reply",
    message: userSays("m-new", text),
    previous,
  };
}

/** A Reply request saying "Hello" in a new Conversation. */
export const hello: ReplyRequest = asking("Hello");
