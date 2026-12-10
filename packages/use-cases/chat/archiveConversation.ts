import type { ChatEvent } from "./events";

export interface ArchiveConversationInput {
  readonly conversationId: string;
}

/**
 * Archives a Conversation: it can still be read, but takes no new Messages.
 * Archiving does not Stop a Reply: the app Stops any Reply in progress first.
 * Archiving an Archived Conversation changes nothing. Pure, so it returns its
 * event rather than streaming it.
 */
export function archiveConversation(
  input: ArchiveConversationInput,
): ChatEvent {
  return { type: "conversationArchived", conversationId: input.conversationId };
}

/** Makes an Archived Conversation active again, so it can be sent to. */
export function unarchiveConversation(
  input: ArchiveConversationInput,
): ChatEvent {
  return {
    type: "conversationUnarchived",
    conversationId: input.conversationId,
  };
}
