import { err, ok, type Result } from "@nanite/lib";
import { z } from "zod";
import type { Clock, IdGenerator } from "../system/ports";
import type { Conversation, UserMessage } from "./conversation";

const sendableTextSchema = z.string().trim().min(1);

type Unsendable = "blank" | "archived" | "replying";

/** Why this text cannot be sent to this Conversation; `undefined` if it can. Pure. */
function sendRefusal(
  conversation: Conversation,
  text: string,
): Unsendable | undefined {
  if (!sendableTextSchema.safeParse(text).success) {
    return "blank";
  }
  if (conversation.lifecycle === "archived") {
    return "archived";
  }
  if (conversation.status === "replying") {
    return "replying";
  }
  return undefined;
}

/** Why a Message was Refused. "unavailable": the clock or ID ports failed. */
export type SendRefusal = Unsendable | "unavailable";

export interface PrepareMessageInput {
  /** The Conversation as the app holds it now. */
  readonly conversation: Conversation;
  /** Markdown, sent as typed. Blank text is Refused. */
  readonly text: string;
}

export interface PrepareMessagePorts {
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

/**
 * A Message that is ready to send: checked, with its IDs and times drawn. Only
 * `prepareMessage` makes one. Send it at once: `sendMessage` does not check it
 * again, so one held back may be sent to a Conversation that has since changed.
 */
export interface PreparedMessage {
  readonly conversation: Conversation;
  readonly message: UserMessage;
  /** The Assistant's Reply to come: its Message ID, and when it starts. */
  readonly reply: { readonly messageId: string; readonly createdAt: string };
}

/**
 * Checks that the User's Message can be sent, then draws its IDs and times.
 * Synchronous, so the caller knows at once whether the Message was accepted:
 * `ok` with the prepared Message, or `err` with why it was Refused. Draws
 * nothing for a Message it Refuses. Never throws. The clock and ID ports have
 * no `Result`, so a throw from them is a bug; with no safety-net wrapper around
 * this use-case, its `catch` is the bug net, and Refuses the Message as
 * "unavailable" so nothing is sent.
 */
export function prepareMessage(
  input: PrepareMessageInput,
  ports: PrepareMessagePorts,
): Result<PreparedMessage, SendRefusal> {
  const refusal = sendRefusal(input.conversation, input.text);
  if (refusal !== undefined) {
    return err(refusal);
  }
  try {
    const message: UserMessage = {
      id: ports.ids.next(),
      role: "user",
      parts: [{ kind: "text", text: input.text }],
      createdAt: ports.clock.now(),
    };
    const reply = { messageId: ports.ids.next(), createdAt: ports.clock.now() };
    return ok({ conversation: input.conversation, message, reply });
  } catch {
    return err("unavailable");
  }
}
