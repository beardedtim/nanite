import { Box, Flex, Text } from "@chakra-ui/react";
import {
  Composer,
  ComposerContext,
  type ComposerContract,
  type ComposerState,
  Transcript,
  TranscriptContext,
  type TranscriptContract,
} from "@nanite/widgets";
import { useCallback, useMemo } from "react";
import { type ChatContract, useChat } from "./ChatContext";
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
  const {
    messages,
    lifecycle,
    send,
    stop,
    describeFeatureCall,
    resolveCitation,
    openCitation,
  } = chat;
  const state = composerState(chat);
  const { scroller, content, onScroll, stick } = useStickToBottom();

  const transcript = useMemo<TranscriptContract>(
    () => ({ messages, describeFeatureCall, resolveCitation, openCitation }),
    [messages, describeFeatureCall, resolveCitation, openCitation],
  );
  // The User has just written something, so show them what comes next.
  const sendAndFollow = useCallback(
    (text: string) => {
      const accepted = send(text);
      if (accepted) {
        stick();
      }
      return accepted;
    },
    [send, stick],
  );
  const composer = useMemo<ComposerContract>(
    () => ({ state, send: sendAndFollow, stop }),
    [state, sendAndFollow, stop],
  );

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
            <Transcript />
          </TranscriptContext>
        </Box>
      </Box>
      <Box flexShrink="0" paddingTop="4">
        <ComposerContext value={composer}>
          <Composer />
        </ComposerContext>
      </Box>
    </Flex>
  );
}
