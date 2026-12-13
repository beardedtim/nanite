import { Box, Flex } from "@chakra-ui/react";
import { PageHeading } from "@nanite/components";
import { Chat, type ChatContract, ChatContext } from "@nanite/features";
import { useCallback, useMemo } from "react";
import { useConversationsStore } from "../../state/conversationsStoreContext";

/** The Conversation the Assistant screen always shows. */
const conversationId = "assistant";

/** This screen handles no Feature Call yet: each is Not available here. */
function describeFeatureCall(): null {
  return null;
}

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
    () => ({
      messages,
      status,
      lifecycle,
      send: sendHere,
      stop: stopHere,
      describeFeatureCall,
    }),
    [messages, status, lifecycle, sendHere, stopHere],
  );

  return (
    // A reading width for the Conversation, centred in the page's frame.
    <Flex
      direction="column"
      flex="1"
      marginInline="auto"
      maxWidth="3xl"
      minHeight="0"
      width="full"
    >
      <PageHeading>Assistant</PageHeading>
      {/* Takes the space left, without growing with the Messages: the
          positioned box has a definite height, so Chat's 100% resolves.
          In a very short window it keeps room for some Messages and the
          Composer, and the page scrolls instead. */}
      <Box flex="1" minHeight="20rem" position="relative">
        <Box inset="0" position="absolute">
          <ChatContext value={contract}>
            {/* Keyed by Conversation, so another one would open at its end. */}
            <Chat key={conversationId} />
          </ChatContext>
        </Box>
      </Box>
    </Flex>
  );
}
