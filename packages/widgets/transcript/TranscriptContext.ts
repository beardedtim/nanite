import type {
  FeatureCallPart,
  LookupPassage,
  Message,
} from "@nanite/use-cases";
import { createContext, use } from "react";

/** One thing a Feature Call was made with, under its label: `Query`, `“grace”`. */
export interface FeatureCallDetail {
  readonly label: string;
  readonly value: string;
}

/** A group of details under a heading of its own, such as one Collection and its Filters. */
export interface FeatureCallGroup {
  readonly heading: string;
  readonly details: readonly FeatureCallDetail[];
}

/** What a Feature Call did, as its card in the Transcript shows it. */
export interface FeatureCallSummary {
  /** What it did, as the card's heading: `Opened Search`. */
  readonly title: string;
  /** What it was made with, each under its label. */
  readonly details: readonly FeatureCallDetail[];
  /** Further details in groups, each under its own heading. */
  readonly groups: readonly FeatureCallGroup[];
}

/** What the Transcript widget needs from its parent. */
export interface TranscriptContract {
  /** Every Message in the Conversation, oldest first. */
  readonly messages: readonly Message[];
  /**
   * What a Feature Call Part did, as its card shows it: `Opened Search`, with
   * its query and its Collections; `null` when nothing here handles it, and
   * the Transcript says "Not available here".
   */
  readonly describeFeatureCall: (
    part: FeatureCallPart,
  ) => FeatureCallSummary | null;
  /**
   * The Passage a Citation, a `passage:<id>` link in a Reply, names: one a
   * Lookup in the Conversation returned, with its place. `undefined` when no
   * Lookup returned it, and the Transcript shows the link's text alone.
   */
  readonly resolveCitation: (id: string) => LookupPassage | undefined;
}

/** What the Transcript widget asks its parent to do. */
export interface TranscriptActions {
  /** Opens a Passage a Citation names, as `resolveCitation` gave it. */
  readonly openCitation: (passage: LookupPassage) => void;
}

export const TranscriptContext = createContext<TranscriptContract | null>(null);
export const TranscriptActionsContext = createContext<TranscriptActions | null>(
  null,
);

export function useTranscript(): TranscriptContract {
  const value = use(TranscriptContext);
  if (value === null) {
    throw new Error(
      "useTranscript must be used inside a <TranscriptContext> provider",
    );
  }
  return value;
}

export function useTranscriptActions(): TranscriptActions {
  const value = use(TranscriptActionsContext);
  if (value === null) {
    throw new Error(
      "useTranscriptActions must be used inside a <TranscriptActionsContext> provider",
    );
  }
  return value;
}
