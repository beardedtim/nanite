import { Box, Flex } from "@chakra-ui/react";
import { Chat, type ChatContract, ChatContext } from "@nanite/features";
import { useCallback, useMemo } from "react";
import { useConversationsStore } from "../../state/conversationsStoreContext";

/** The Conversation the Assistant screen always shows. */
const conversationId = "assistant";

/**
 * Talking to the Assistant. Turns the `assistant` Conversation into the Chat
 * contract. Chat fills the height it is given, so the screen grows to fill
 * the rest of the viewport below its heading and no further: the Messages
 * scroll and the Composer stays at the bottom.
 */
export function AssistantScreen() {
  const store = useConversationsStore();
  const { messages, status, lifecycle } = store.conversation(conversationId);
  const { send, stop } = store;

  const sendHere = useCallback(
    (text: string) => send(conversationId, text),
    [send],
  );
  const stopHere = useCallback(() => stop(conversationId), [stop]);

  const contract = useMemo<ChatContract>(
    () => ({ messages, status, lifecycle, send: sendHere, stop: stopHere }),
    [messages, status, lifecycle, sendHere, stopHere],
  );

  return (
    // Lines up with the navigation links. Other screens have no padding yet
    // (see the plan's follow-ups); Chat needs it, or it touches both edges.
    <Flex direction="column" flex="1" minHeight="0" paddingInline="4">
      <h1>Assistant</h1>
      {/* Takes the space left, without growing with the Messages: the
          positioned box has a definite height, so Chat's 100% resolves.
          In a very short window it keeps room for some Messages and the
          Composer, and the page scrolls instead. */}
      <Box flex="1" minHeight="20rem" position="relative">
        <Box inset="0" paddingBottom="4" position="absolute">
          <ChatContext value={contract}>
            {/* Keyed by Conversation, so another one would open at its end. */}
            <Chat key={conversationId} />
          </ChatContext>
        </Box>
      </Box>
    </Flex>
  );
}
