import { fixedClock, fixedNow, sequentialIds } from "../system/testPorts";
import {
  type ChatState,
  chatReducer,
  conversationIn,
  initialChatState,
} from "./chatReducer";
import {
  type AssistantMessage,
  type Conversation,
  emptyConversation,
  type Message,
  type UserMessage,
} from "./conversation";
import type { ChatEvent } from "./events";
import type { AssistantApi, ReplyChunk } from "./ports";
import { prepareMessage } from "./prepareMessage";
import { sendMessage } from "./sendMessage";

/**
 * Fixtures and an inline fake Assistant for the Chat use-case tests. Not
 * exported from the package: adapters ship their own fakes.
 */

export const conversationId = "c-1";

/** The Reply `send()` starts: IDs come from `sequentialIds("m")`. */
export const reply = { conversationId, messageId: "m-2" };

/** The User's Message `send()` sends by default. */
export const sentMessage: UserMessage = {
  id: "m-1",
  role: "user",
  parts: [{ kind: "text", text: "Hello" }],
  createdAt: fixedNow,
};

/** What `send()` yields before the Assistant is asked: the Reply is Waiting. */
export const requested: readonly ChatEvent[] = [
  { type: "messageSent", conversationId, message: sentMessage },
  { type: "replyRequested", ...reply, createdAt: fixedNow },
];

/** What `send()` yields once the Assistant starts: the Reply is Streaming. */
export const started: readonly ChatEvent[] = [
  { type: "replyStarted", ...reply },
];

/** A promise that never settles: an Assistant that has gone quiet. */
export function never(): Promise<never> {
  return new Promise<never>(() => undefined);
}

/**
 * Resolves once `signal` aborts. An Assistant that awaits it, then returns,
 * ends its stream quietly on a Stop, as the port asks.
 */
export function endOnAbort(signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve) => {
    signal.addEventListener("abort", () => resolve());
  });
}

/**
 * Rejects with an `AbortError` once `signal` aborts, as `fetch` does. An
 * Assistant whose stream rejects is a bug: the port asks it to end quietly
 * (`endOnAbort`). Tests use this to show the bug path still ends as Stopped.
 */
export function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () =>
      reject(new DOMException("The operation was aborted.", "AbortError")),
    );
  });
}

/**
 * An inline fake Assistant. `script` streams the chunks; `record.calls` holds
 * the Messages and signal of each call, and `record.closed` counts streams
 * that were cleaned up.
 */
export function fakeAssistant(
  script: (
    signal: AbortSignal,
  ) => AsyncIterable<ReplyChunk> | Iterable<ReplyChunk>,
) {
  const calls: { messages: readonly Message[]; signal: AbortSignal }[] = [];
  const record = { calls, closed: 0 };
  const assistant: AssistantApi = {
    reply: (messages, signal) => {
      calls.push({ messages, signal });
      return (async function* () {
        try {
          yield* script(signal);
        } finally {
          record.closed += 1;
        }
      })();
    },
  };
  return { assistant, record };
}

/** A fake Assistant that streams exactly these chunks. */
export function saying(...chunks: ReplyChunk[]) {
  return fakeAssistant(() => chunks);
}

/**
 * Prepares a Message with fixed time and IDs, then runs `sendMessage` on it.
 * Fails the test loudly if the Message is Refused.
 */
export function send(
  assistant: AssistantApi,
  options: {
    conversation?: Conversation;
    text?: string;
    signal?: AbortSignal;
  } = {},
) {
  const result = prepareMessage(
    {
      conversation: options.conversation ?? emptyConversation(conversationId),
      text: options.text ?? "Hello",
    },
    { clock: fixedClock(), ids: sequentialIds("m") },
  );
  if (!result.ok) {
    throw new Error(`The test Message was Refused: ${result.error}`);
  }
  return sendMessage(result.value, {
    assistant,
    signal: options.signal ?? new AbortController().signal,
  });
}

/** Pulls events until `stop` matches one, returning those pulled. */
export async function pullUntil(
  generator: AsyncGenerator<ChatEvent, unknown>,
  stop: (event: ChatEvent) => boolean,
  events: ChatEvent[] = [],
): Promise<ChatEvent[]> {
  const step = await generator.next();
  if (step.done === true) {
    throw new Error("The use-case ended before the expected event");
  }
  events.push(step.value);
  return stop(step.value) ? events : pullUntil(generator, stop, events);
}

/** The Conversation the reducer makes of these events. */
export function folded(events: readonly ChatEvent[]): Conversation {
  return conversationIn(
    events.reduce(chatReducer, initialChatState),
    conversationId,
  );
}

/** The Reply held by `stateWith()`, for reducer tests. */
export const inReply = { conversationId, messageId: "reply-1" };

/** The User's Message held by `stateWith()`. */
export const question: UserMessage = {
  id: "m-1",
  role: "user",
  parts: [{ kind: "text", text: "What is **nanite**?" }],
  createdAt: fixedNow,
};

/** The Reply held by `stateWith()`: one text Part, still Streaming. */
export function aReply(
  overrides: Partial<AssistantMessage> = {},
): AssistantMessage {
  return {
    id: inReply.messageId,
    role: "assistant",
    parts: [{ kind: "text", text: "A framework" }],
    createdAt: fixedNow,
    outcome: { state: "replying", phase: "streaming" },
    ...overrides,
  };
}

/** State holding one Conversation: `question`, then `aReply()` replying. */
export function stateWith(conversation: Partial<Conversation> = {}): ChatState {
  return new Map([
    [
      conversationId,
      {
        id: conversationId,
        messages: [question, aReply()],
        status: "replying",
        lifecycle: "active",
        ...conversation,
      },
    ],
  ]);
}

/** Folds the events through the reducer, starting from `state`. */
export function fold(
  state: ChatState,
  events: readonly ChatEvent[],
): ChatState {
  return events.reduce(chatReducer, state);
}
