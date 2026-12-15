import { UiProvider } from "@nanite/components";
import type {
  AssistantMessage,
  Message,
  Part,
  ReplyOutcome,
} from "@nanite/use-cases";
import { Transcript } from "./Transcript";
import {
  type TranscriptActions,
  TranscriptActionsContext,
  type TranscriptContract,
  TranscriptContext,
} from "./TranscriptContext";

// Test support, not exported from the package.

const createdAt = "2026-12-09T10:00:00.000Z";

export function text(markdown: string): Part {
  return { kind: "text", text: markdown };
}

export function thought(plain: string): Part {
  return { kind: "thinking", text: plain };
}

export function lookup(label: string, ok = true): Part {
  return { kind: "lookup", label, ok, passages: [] };
}

export function fromUser(id: string, markdown: string): Message {
  return { id, role: "user", parts: [text(markdown)], createdAt };
}

export function fromAssistant(
  id: string,
  parts: readonly Part[],
  outcome: ReplyOutcome = { state: "finished" },
): AssistantMessage {
  return { id, role: "assistant", parts, createdAt, outcome };
}

/**
 * The Transcript with its parent faked one level up. Unless `contract` says
 * otherwise, the parent handles no Feature Call and resolves no Citation;
 * unless `actions` says otherwise, opening a Citation does nothing.
 */
export function transcriptWith(
  contract: Partial<TranscriptContract>,
  actions: Partial<TranscriptActions> = {},
) {
  return (
    <UiProvider>
      <TranscriptContext
        value={{
          messages: [],
          describeFeatureCall: () => null,
          resolveCitation: () => undefined,
          ...contract,
        }}
      >
        <TranscriptActionsContext
          value={{ openCitation: () => undefined, ...actions }}
        >
          <Transcript />
        </TranscriptActionsContext>
      </TranscriptContext>
    </UiProvider>
  );
}
