import type {
  FeatureCallPart,
  LookupPassage,
  Message,
} from "@nanite/use-cases";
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
  /**
   * The Passage a Citation, a `passage:<id>` link in a Reply, names: one a
   * Lookup in the Conversation returned, with its place. `undefined` when no
   * Lookup returned it, and the Transcript shows the link's text alone.
   */
  readonly resolveCitation: (id: string) => LookupPassage | undefined;
  /** Opens a Passage a Citation names, as `resolveCitation` gave it. */
  readonly openCitation: (passage: LookupPassage) => void;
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
