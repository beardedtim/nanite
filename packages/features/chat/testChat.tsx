import { Box } from "@chakra-ui/react";
import { UiProvider } from "@nanite/components";
import type {
  AssistantMessage,
  LookupPassage,
  Message,
  ReplyOutcome,
  UserMessage,
} from "@nanite/use-cases";
import { Chat } from "./Chat";
import {
  type ChatActions,
  ChatActionsContext,
  ChatContext,
  type ChatContract,
} from "./ChatContext";

// Test support, not exported from the package.

const createdAt = "2026-12-09T10:00:00.000Z";

/** The height the parent gives Chat in tests. */
const chatHeightPx = 400;

/** What the feature asked its parent to do, in order. */
export type ChatCall =
  | readonly ["send", string]
  | readonly ["stop"]
  | readonly ["openCitation", LookupPassage];

export function fromUser(id: string, markdown: string): UserMessage {
  return {
    id,
    role: "user",
    parts: [{ kind: "text", text: markdown }],
    createdAt,
  };
}

export function fromAssistant(
  id: string,
  markdown: string,
  outcome: ReplyOutcome = { state: "finished" },
): AssistantMessage {
  return {
    id,
    role: "assistant",
    parts: [{ kind: "text", text: markdown }],
    createdAt,
    outcome,
  };
}

/** A Conversation long enough to scroll in `chatHeightPx`. */
export function longConversation(count = 12): Message[] {
  return Array.from({ length: count }, (_, index) =>
    index % 2 === 0
      ? fromUser(`m${index}`, `Question ${index}`)
      : fromAssistant(`m${index}`, `Answer ${index}\n\nWith a second line.`),
  );
}

/**
 * Chat under a fake parent, whose state `overrides` can adjust. Its actions
 * record what Chat asks it to do into `calls`; `send` accepts unless
 * `accepts` is false.
 */
export function chatWith(
  calls: ChatCall[],
  overrides: Partial<ChatContract> = {},
  accepts = true,
) {
  const contract: ChatContract = {
    messages: [],
    status: "idle",
    lifecycle: "active",
    describeFeatureCall: () => null,
    resolveCitation: () => undefined,
    ...overrides,
  };
  const actions: ChatActions = {
    send: (text) => {
      calls.push(["send", text]);
      return accepts;
    },
    stop: () => {
      calls.push(["stop"]);
    },
    openCitation: (passage) => {
      calls.push(["openCitation", passage]);
    },
  };
  return (
    <UiProvider>
      <Box height={`${chatHeightPx}px`}>
        <ChatContext value={contract}>
          <ChatActionsContext value={actions}>
            <Chat />
          </ChatActionsContext>
        </ChatContext>
      </Box>
    </UiProvider>
  );
}
