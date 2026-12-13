import type { FeatureCallPart, Message } from "@nanite/use-cases";
import { createContext, use } from "react";

/** What the Transcript widget needs from its parent. */
export interface TranscriptContract {
  /** Every Message in the Conversation, oldest first. */
  readonly messages: readonly Message[];
  /**
   * What a Feature Call Part did, in one short line, such as `Opened Search
   * for “grace”`; `null` when nothing here handles it, and the Transcript
   * says "Not available here".
   */
  readonly describeFeatureCall: (part: FeatureCallPart) => string | null;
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
