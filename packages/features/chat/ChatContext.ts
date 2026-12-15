import type {
  ConversationLifecycle,
  ConversationStatus,
  FeatureCallPart,
  LookupPassage,
  Message,
} from "@nanite/use-cases";
import type { FeatureCallSummary } from "@nanite/widgets";
import { createContext, use } from "react";

/** A Feature Call's card, as the Transcript shows it. */
export type {
  FeatureCallDetail,
  FeatureCallGroup,
  FeatureCallSummary,
} from "@nanite/widgets";

/**
 * What the Chat feature needs from its parent: one Conversation, as it
 * reads it. Chat does not know which Conversation it is, or which screen it
 * is on.
 */
export interface ChatContract {
  /** Every Message in the Conversation, oldest first. */
  readonly messages: readonly Message[];
  /** `"replying"` while the Assistant is producing a Reply. */
  readonly status: ConversationStatus;
  /** An `"archived"` Conversation can be read but not sent to. */
  readonly lifecycle: ConversationLifecycle;
  /**
   * What a Feature Call Part did, as its card shows it: `Opened Search`, with
   * its query and its Collections; `null` when this screen does not handle
   * it, and Chat says "Not available here".
   */
  readonly describeFeatureCall: (
    part: FeatureCallPart,
  ) => FeatureCallSummary | null;
  /**
   * The Passage a Citation, a `passage:<id>` link in a Reply, names: one a
   * Lookup in the Conversation returned. `undefined` when none did, and Chat
   * shows the link's text alone.
   */
  readonly resolveCitation: (id: string) => LookupPassage | undefined;
}

/** What the Chat feature asks its parent to do: write to the Conversation, and open a Citation. */
export interface ChatActions {
  /**
   * Sends the User's Message. Called only while the Conversation is active
   * and idle, never with blank text; the text is passed exactly as typed,
   * since spacing is Markdown. Returns whether the Message was accepted:
   * return `false` when the send is refused or cannot start, and the User's
   * text stays in the Composer.
   */
  readonly send: (text: string) => boolean;
  /** Stops the Reply in progress. Called only while `"replying"`. */
  readonly stop: () => void;
  /** Opens a Passage a Citation names, as `resolveCitation` gave it. */
  readonly openCitation: (passage: LookupPassage) => void;
}

export const ChatContext = createContext<ChatContract | null>(null);
export const ChatActionsContext = createContext<ChatActions | null>(null);

export function useChat(): ChatContract {
  const value = use(ChatContext);
  if (value === null) {
    throw new Error("useChat must be used inside a <ChatContext> provider");
  }
  return value;
}

export function useChatActions(): ChatActions {
  const value = use(ChatActionsContext);
  if (value === null) {
    throw new Error(
      "useChatActions must be used inside a <ChatActionsContext> provider",
    );
  }
  return value;
}
