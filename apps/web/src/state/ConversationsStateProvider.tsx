import type { ReactNode } from "react";
import { ConversationsStoreContext } from "./conversationsStoreContext";
import {
  type ConversationsAdapters,
  useConversationsState,
} from "./useConversationsState";

interface ConversationsStateProviderProps {
  readonly adapters: ConversationsAdapters;
  readonly children: ReactNode;
}

/**
 * Holds every Conversation for the whole app. It sits above the routes, so a
 * Conversation, and a Reply still streaming into it, outlive any one screen.
 * They live in memory only: a reload starts fresh.
 */
export function ConversationsStateProvider({
  adapters,
  children,
}: ConversationsStateProviderProps) {
  const store = useConversationsState(adapters);
  return (
    <ConversationsStoreContext value={store}>
      {children}
    </ConversationsStoreContext>
  );
}
