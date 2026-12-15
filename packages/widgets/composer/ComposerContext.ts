import { createContext, use } from "react";

/**
 * Where the Conversation stands, as far as writing to it goes.
 *
 * - `"ready"`: the User can send a Message.
 * - `"replying"`: a Reply is in progress, so the User can Stop it but not
 *   send (one Reply at a time). Typing a draft is still allowed.
 * - `"archived"`: the Conversation is Archived, so nothing can be sent.
 */
export type ComposerState = "ready" | "replying" | "archived";

/** What the Composer widget needs from its parent. */
export interface ComposerContract {
  readonly state: ComposerState;
}

/** What the Composer widget asks its parent to do. */
export interface ComposerActions {
  /**
   * Sends the User's Message. Called only while `"ready"`, never with blank
   * text. The text is passed exactly as typed, since spacing is Markdown.
   * Returns whether the Message was accepted: the Composer clears its draft
   * only then, so a refused send keeps what the User wrote.
   */
  readonly send: (text: string) => boolean;
  /** Stops the Reply in progress. Called only while `"replying"`. */
  readonly stop: () => void;
}

export const ComposerContext = createContext<ComposerContract | null>(null);
export const ComposerActionsContext = createContext<ComposerActions | null>(
  null,
);

export function useComposer(): ComposerContract {
  const value = use(ComposerContext);
  if (value === null) {
    throw new Error(
      "useComposer must be used inside a <ComposerContext> provider",
    );
  }
  return value;
}

export function useComposerActions(): ComposerActions {
  const value = use(ComposerActionsContext);
  if (value === null) {
    throw new Error(
      "useComposerActions must be used inside a <ComposerActionsContext> provider",
    );
  }
  return value;
}
