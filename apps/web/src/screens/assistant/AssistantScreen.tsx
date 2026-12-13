import { Box, Flex, useBreakpointValue } from "@chakra-ui/react";
import { PageHeading } from "@nanite/components";
import { Chat, type ChatContract, ChatContext } from "@nanite/features";
import { type FeatureCallPart, readSearchStart } from "@nanite/use-cases";
import { useCallback, useId, useMemo } from "react";
import { useConversationsStore } from "../../state/conversationsStoreContext";
import { useWorkspace } from "./useWorkspace";
import { useWorkspaceFocus } from "./useWorkspaceFocus";
import { Workspace } from "./Workspace";
import { WorkspaceTabs } from "./WorkspaceTabs";

/** The Conversation the Assistant screen always shows. */
const conversationId = "assistant";

/**
 * What a Feature Call Part says in the Transcript: the Search it opened, or
 * `null` (Not available here) for any call this screen cannot carry out.
 */
function describeFeatureCall(part: FeatureCallPart): string | null {
  const start = readSearchStart(part);
  return start === undefined ? null : `Opened Search for “${start.query}”`;
}

/** The `assistant` Conversation as the Chat contract. */
function useAssistantChat() {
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
  return contract;
}

/**
 * Talking to the Assistant. Turns the `assistant` Conversation into the Chat
 * contract, and carries out its `search:start` Feature Calls in the
 * Workspace. Chat fills the height it is given, so the screen grows to fill
 * the rest of the viewport below its heading and no further: the Messages
 * scroll and the Composer stays at the bottom.
 *
 * - Each new Launch replaces the Workspace's Search and opens the Workspace.
 * - At `lg` and wider the Workspace sits beside the Chat. Below that, tabs
 *   switch between them.
 * - The Chat stays mounted in one place whatever is shown, so a half-written
 *   Message survives the Workspace opening.
 * - Focus follows when the Workspace hides the Chat or goes away.
 */
export function AssistantScreen() {
  const contract = useAssistantChat();
  const { shown, tab, choose, close } = useWorkspace(contract.messages);
  const wide =
    useBreakpointValue({ base: false, lg: true }, { ssr: false }) ?? false;
  const beside = shown !== null && wide;
  const tabbed = shown !== null && !wide;
  const tabIds = { chat: useId(), search: useId() };
  const panelIds = { chat: useId(), search: useId() };
  const focus = useWorkspaceFocus({ tabbed, tab, shown, close });

  return (
    <Flex
      direction="column"
      flex="1"
      marginInline="auto"
      // A reading width for the Conversation alone; with the Workspace
      // beside it, the page's whole frame.
      maxWidth={beside ? undefined : "3xl"}
      minHeight="0"
      width="full"
    >
      <PageHeading>Assistant</PageHeading>
      {tabbed ? (
        <WorkspaceTabs
          choose={choose}
          panelIds={panelIds}
          ref={focus.tablist}
          tab={tab}
          tabIds={tabIds}
        />
      ) : null}
      {/* Takes the space left, without growing with the Messages: the
          positioned box has a definite height, so Chat's 100% resolves.
          In a very short window it keeps room for some Messages and the
          Composer, and the page scrolls instead. */}
      <Box flex="1" minHeight="20rem" position="relative">
        <Flex gap="8" inset="0" position="absolute">
          <Box
            aria-labelledby={tabbed ? tabIds.chat : undefined}
            flexShrink="0"
            height="full"
            hidden={tabbed && tab !== "chat"}
            id={panelIds.chat}
            maxWidth={beside ? "xl" : undefined}
            position="relative"
            role={tabbed ? "tabpanel" : undefined}
            width="full"
            {...focus.chatPanel}
          >
            <ChatContext value={contract}>
              {/* Keyed by Conversation, so another one would open at its end. */}
              <Chat key={conversationId} />
            </ChatContext>
          </Box>
          {shown === null ? null : (
            <Box
              aria-labelledby={tabbed ? tabIds.search : undefined}
              flex="1"
              height="full"
              hidden={tabbed && tab !== "search"}
              id={panelIds.search}
              minWidth="0"
              role={tabbed ? "tabpanel" : undefined}
            >
              <Workspace launch={shown} onClose={focus.closeWorkspace} />
            </Box>
          )}
        </Flex>
      </Box>
    </Flex>
  );
}
