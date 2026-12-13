import {
  type AssistantApi,
  archiveConversation,
  type ChatEvent,
  type ChatState,
  type Clock,
  type Conversation,
  chatReducer,
  conversationIn,
  type IdGenerator,
  initialChatState,
  prepareMessage,
  sendMessage,
  unarchiveConversation,
} from "@nanite/use-cases";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { drain } from "./drain";

/** The adapters the Chat use-cases run on. */
export interface ConversationsAdapters {
  readonly assistant: AssistantApi;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

/** The app's Conversations: what the reducer holds, and how to change them. */
export interface ConversationsStore {
  /** The Conversation with this ID; one not seen yet is empty, active and idle. */
  readonly conversation: (id: string) => Conversation;
  /**
   * Sends the User's Message and streams the Reply. Returns whether the
   * Message was accepted: `false` when it is Refused, or when a Reply this
   * app started is still streaming.
   */
  readonly send: (id: string, text: string) => boolean;
  /** Stops the Reply in progress, keeping what it said so far. */
  readonly stop: (id: string) => void;
  /** Archives the Conversation, which Stops any Reply in progress. */
  readonly archive: (id: string) => void;
  readonly unarchive: (id: string) => void;
}

/**
 * Holds every Conversation and runs the Chat use-cases on `adapters`.
 *
 * - Events fold through `chatReducer` into a ref at once, and into React
 *   state at most once per animation frame, so a Reply streaming many deltas
 *   a frame renders once a frame. `send` reads the ref, so it always sees the
 *   Conversation as it is now, not as it was last rendered.
 * - One `AbortController` per Conversation with a Reply going. It is how the
 *   app Stops that Reply, and its presence refuses a second send
 *   synchronously, because `replyRequested` arrives later.
 * - Unmounting Stops every Reply in progress and cancels a pending frame.
 *
 * `adapters` are fixed for the lifetime of the component: the first ones are
 * kept and later ones ignored.
 */
export function useConversationsState(
  adapters: ConversationsAdapters,
): ConversationsStore {
  const [ports] = useState(adapters);
  const current = useRef<ChatState>(initialChatState);
  const [state, setState] = useState<ChatState>(initialChatState);
  const [controllers] = useState(() => new Map<string, AbortController>());
  // The frame that will copy `current` into `state`, while one is pending.
  const pendingFrame = useRef<number | null>(null);

  const fold = useCallback((event: ChatEvent) => {
    current.current = chatReducer(current.current, event);
    if (pendingFrame.current === null) {
      pendingFrame.current = requestAnimationFrame(() => {
        pendingFrame.current = null;
        setState(current.current);
      });
    }
  }, []);

  const send = useCallback(
    (id: string, text: string): boolean => {
      // A Reply this app is still streaming, whose `replyRequested` may not have
      // been folded yet. The rule itself ("one Reply at a time") is the domain's.
      if (controllers.has(id)) {
        return false;
      }
      const result = prepareMessage(
        { conversation: conversationIn(current.current, id), text },
        ports,
      );
      if (!result.ok) {
        return false;
      }
      const controller = new AbortController();
      controllers.set(id, controller);
      const events = sendMessage(result.value, {
        assistant: ports.assistant,
        signal: controller.signal,
      });
      void drain(events, fold).finally(() => {
        if (controllers.get(id) === controller) {
          controllers.delete(id);
        }
      });
      return true;
    },
    [controllers, fold, ports],
  );

  const stop = useCallback(
    (id: string) => {
      controllers.get(id)?.abort();
    },
    [controllers],
  );

  const archive = useCallback(
    (id: string) => {
      fold(archiveConversation({ conversationId: id }));
      // The reducer has already Stopped the Reply; this ends the Assistant's stream.
      stop(id);
    },
    [fold, stop],
  );

  const unarchive = useCallback(
    (id: string) => {
      fold(unarchiveConversation({ conversationId: id }));
    },
    [fold],
  );

  // StrictMode runs this cleanup once on mount, before any send, so it
  // aborts nothing then. Clearing the marker lets the next fold schedule a
  // new frame, which pushes the whole of `current`, so nothing is lost.
  useEffect(
    () => () => {
      for (const controller of controllers.values()) {
        controller.abort();
      }
      if (pendingFrame.current !== null) {
        cancelAnimationFrame(pendingFrame.current);
        pendingFrame.current = null;
      }
    },
    [controllers],
  );

  return useMemo(
    () => ({
      conversation: (id: string) => conversationIn(state, id),
      send,
      stop,
      archive,
      unarchive,
    }),
    [state, send, stop, archive, unarchive],
  );
}
