import {
  type AssistantApi,
  type ChatEvent,
  type ChatState,
  type Clock,
  type Conversation,
  chatReducer,
  conversationIn,
  archiveConversation,
  type IdGenerator,
  initialChatState,
  replyFailedMessage,
  type SendMessagePorts,
  sendMessage,
  unarchiveConversation,
} from "@nanite/use-cases";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Events = AsyncGenerator<ChatEvent, unknown>;

/**
 * The clock and IDs for one send, noting whether either threw. `sendMessage`
 * calls them before its first event, so a send whose ports failed has sent
 * nothing.
 */
function watchedPorts(adapters: { clock: Clock; ids: IdGenerator }) {
  let failed = false;
  function watched<Result>(call: () => Result): Result {
    try {
      return call();
    } catch (error) {
      failed = true;
      throw error;
    }
  }
  const clock: Clock = { now: () => watched(() => adapters.clock.now()) };
  const ids: IdGenerator = { next: () => watched(() => adapters.ids.next()) };
  return { failed: () => failed, clock, ids };
}

/** The Reply a send has started, once its `replyStarted` has arrived. */
interface Started {
  messageId?: string;
}

/** Folds each event of a send to the end, starting with `first` if given. */
async function drain(
  events: Events,
  fold: (event: ChatEvent) => void,
  started: Started,
  first?: Promise<IteratorResult<ChatEvent, unknown>>,
): Promise<void> {
  const step = await (first ?? events.next());
  if (step.done === true) {
    return;
  }
  if (step.value.type === "replyStarted") {
    started.messageId = step.value.messageId;
  }
  fold(step.value);
  return drain(events, fold, started);
}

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
   * Message was accepted: `false` for blank text, an Archived Conversation, a
   * Reply already going, or a send that failed before anything was sent.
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
 * - Events fold through `chatReducer` into a ref at once, then into React
 *   state, so a send always sees the Conversation as it is now, not as it
 *   was last rendered.
 * - One `AbortController` per Conversation with a Reply going. Its presence
 *   refuses a second send synchronously: two sends in one tick would both
 *   see an idle Conversation, since `replyStarted` arrives later.
 * - A use-case that throws after its Reply has started ends that Reply as
 *   failed, so the User is told and can send again.
 * - Unmounting Stops every Reply in progress.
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

  const fold = useCallback((event: ChatEvent) => {
    current.current = chatReducer(current.current, event);
    setState(current.current);
  }, []);

  /** Drains a send's events to the end. Never rejects. */
  const run = useCallback(
    async (
      id: string,
      controller: AbortController,
      first: Promise<IteratorResult<ChatEvent, unknown>>,
      events: Events,
    ) => {
      const started: Started = {};
      try {
        await drain(events, fold, started, first);
      } catch {
        // `sendMessage` reports a failed Reply as an event; this covers one
        // that throws anyway, so the Reply does not stay "replying".
        const { messageId } = started;
        if (messageId !== undefined) {
          fold({
            type: "replyFailed",
            conversationId: id,
            messageId,
            error: replyFailedMessage,
          });
        }
      } finally {
        if (controllers.get(id) === controller) {
          controllers.delete(id);
        }
      }
    },
    [controllers, fold],
  );

  const send = useCallback(
    (id: string, text: string): boolean => {
      const conversation = conversationIn(current.current, id);
      // Keep these in step with the refusals at the top of `sendMessage`
      // (packages/use-cases/chat/sendMessage.ts): a send it refuses there
      // yields nothing, so it must be refused here, or `send` would return
      // `true` and the Composer would clear text that was never sent.
      if (
        controllers.has(id) ||
        text.trim() === "" ||
        conversation.lifecycle === "archived" ||
        conversation.status === "replying"
      ) {
        return false;
      }
      const controller = new AbortController();
      const { failed, clock, ids } = watchedPorts(ports);
      const sendPorts: SendMessagePorts = {
        assistant: ports.assistant,
        clock,
        ids,
        signal: controller.signal,
      };
      const events = sendMessage({ conversation, text }, sendPorts);
      // An async generator runs its body up to the first `yield` inside this
      // call, so a clock or ID failure is known before returning.
      const first = events.next();
      if (failed()) {
        first.catch(() => undefined);
        return false;
      }
      controllers.set(id, controller);
      void run(id, controller, first, events);
      return true;
    },
    [controllers, ports, run],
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
  // aborts nothing then.
  useEffect(
    () => () => {
      for (const controller of controllers.values()) {
        controller.abort();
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
