import type { Message } from "@nanite/use-cases";
import { createContext, use } from "react";

/** What the Transcript widget needs from its parent. */
export interface TranscriptContract {
  /** Every Message in the Conversation, oldest first. */
  readonly messages: readonly Message[];
  /** Whether the Assistant is producing a Reply right now. */
  readonly replying: boolean;
}

export const TranscriptContext = createContext<TranscriptContract | null>(null);

export function useTranscript(): TranscriptContract {
  const value = use(TranscriptContext);
  if (value === null) {
    throw new Error(
      "useTranscript must be used inside a <TranscriptContext> provider",
    );
  }
  return value;
}
