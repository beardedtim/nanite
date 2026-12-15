import { Box, Flex, Text } from "@chakra-ui/react";
import { useStableActions } from "@nanite/components";
import {
  Composer,
  type ComposerActions,
  ComposerActionsContext,
  ComposerContext,
  type ComposerContract,
  type ComposerState,
  Transcript,
  type TranscriptActions,
  TranscriptActionsContext,
  TranscriptContext,
  type TranscriptContract,
} from "@nanite/widgets";
import { useMemo } from "react";
import { type ChatContract, useChat, useChatActions } from "./ChatContext";
import { useStickToBottom } from "./useStickToBottom";

/** What the Composer may do: Archived wins over a Reply in progress. */
function composerState({ status, lifecycle }: ChatContract): ComposerState {
  if (lifecycle === "archived") {
    return "archived";
  }
  return status === "replying" ? "replying" : "ready";
}

/**
 * A Conversation with the Assistant: its Messages, which scroll, and the
 * Composer below them. Chat fills the height its parent gives it, so give it
 * one. While a Reply streams in, Chat follows it to the bottom unless the User
 * has scrolled up to read.
 */
export function Chat() {
  const chat = useChat();
  const { messages, lifecycle, describeFeatureCall, resolveCitation } = chat;
  const { send, stop, openCitation } = useChatActions();
  const state = composerState(chat);
  const { scroller, content, onScroll, stick } = useStickToBottom();

  const transcript = useMemo<TranscriptContract>(
    () => ({ messages, describeFeatureCall, resolveCitation }),
    [messages, describeFeatureCall, resolveCitation],
  );
  const transcriptActions = useStableActions<TranscriptActions>({
    openCitation,
  });
  const composer = useMemo<ComposerContract>(() => ({ state }), [state]);
  const composerActions = useStableActions<ComposerActions>({
    // The User has just written something, so show them what comes next.
    send: (text) => {
      const accepted = send(text);
      if (accepted) {
        stick();
      }
      return accepted;
    },
    stop,
  });

  let empty: string | null = null;
  if (messages.length === 0) {
    empty =
      lifecycle === "archived"
        ? "This Conversation has no Messages."
        : "Ask the Assistant anything.";
  }

  return (
    <Flex direction="column" height="100%" minHeight="0">
      {/* Focusable so keyboard Users can scroll back in every browser; a
          group with its own name, so the log inside is not announced twice. */}
      <Box
        aria-label="Messages"
        flex="1"
        _focusVisible={{
          outline: "2px solid",
          outlineColor: "colorPalette.focusRing",
          outlineOffset: "-2px",
        }}
        minHeight="0"
        onScroll={onScroll}
        overflowY="auto"
        paddingBlock="4"
        paddingInline="1"
        ref={scroller}
        role="group"
        tabIndex={0}
      >
        <Box ref={content}>
          {empty === null ? null : (
            <Text color="fg.muted" paddingBlock="8" textAlign="center">
              {empty}
            </Text>
          )}
          <TranscriptContext value={transcript}>
            <TranscriptActionsContext value={transcriptActions}>
              <Transcript />
            </TranscriptActionsContext>
          </TranscriptContext>
        </Box>
      </Box>
      <Box flexShrink="0" paddingTop="4">
        <ComposerContext value={composer}>
          <ComposerActionsContext value={composerActions}>
            <Composer />
          </ComposerActionsContext>
        </ComposerContext>
      </Box>
    </Flex>
  );
}
