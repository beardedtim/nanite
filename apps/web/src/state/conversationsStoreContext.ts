import { createContext, use } from "react";
import type { ConversationsStore } from "./useConversationsState";

/**
 * App-private: how screens below `ConversationsStateProvider` reach the
 * Conversations. Features never see it; screens turn it into their contracts.
 */
export const ConversationsStoreContext =
  createContext<ConversationsStore | null>(null);

export function useConversationsStore(): ConversationsStore {
  const value = use(ConversationsStoreContext);
  if (value === null) {
    throw new Error(
      "useConversationsStore must be used inside a <ConversationsStateProvider>",
    );
  }
  return value;
}
