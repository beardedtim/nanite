import {
  type AssistantMessage,
  type Conversation,
  emptyConversation,
  type Message,
  type Part,
  type ReplyOutcome,
  type StreamedPartKind,
} from "./conversation";
import type { ChatEvent } from "./events";

function withConversation(
  state: ChatState,
  conversation: Conversation,
): ChatState {
  return new Map(state).set(conversation.id, conversation);
}

/** A new, empty Part; `undefined` for a kind this version does not know. */
function emptyPart(kind: StreamedPartKind): Part | undefined {
  switch (kind) {
    case "text":
    case "thinking":
      return { kind, text: "" };
    default:
      kind satisfies never;
      return undefined;
  }
}

/**
 * Applies `change` to the Reply the event names.
 * Leaves state alone (the same object) when the Conversation or Message is
 * unknown, the Message is not a Reply in progress, or `change` returns
 * `undefined`.
 */
function changingReply(
  state: ChatState,
  { conversationId, messageId }: { conversationId: string; messageId: string },
  change: (reply: AssistantMessage) => AssistantMessage | undefined,
  settles = false,
): ChatState {
  const conversation = state.get(conversationId);
  const index = conversation?.messages.findIndex(
    (message) => message.id === messageId,
  );
  if (conversation === undefined || index === undefined || index === -1) {
    return state;
  }
  const reply = conversation.messages[index];
  if (reply?.role !== "assistant" || reply.outcome.state !== "replying") {
    return state;
  }
  const changed = change(reply);
  if (changed === undefined) {
    return state;
  }
  return withConversation(state, {
    ...conversation,
    messages: conversation.messages.with(index, changed),
    status: settles ? "idle" : conversation.status,
  });
}

/**
 * Wraps a change to a Reply so a Waiting Reply also becomes Streaming, even
 * when `change` has nothing to apply. A Streaming Reply is left to `change`.
 */
function streaming(
  change: (reply: AssistantMessage) => AssistantMessage | undefined,
) {
  return (reply: AssistantMessage): AssistantMessage | undefined => {
    const changed = change(reply);
    return reply.outcome.state === "replying" &&
      reply.outcome.phase === "waiting"
      ? {
          ...(changed ?? reply),
          outcome: { state: "replying", phase: "streaming" },
        }
      : changed;
  };
}

/** Adds `part` to the Reply, only when it comes next, at `index`. */
function appending(index: number, part: Part | undefined) {
  return (reply: AssistantMessage): AssistantMessage | undefined =>
    part !== undefined && index === reply.parts.length
      ? { ...reply, parts: [...reply.parts, part] }
      : undefined;
}

/** Nothing to apply: only the phase can change. */
function unchanged(): undefined {
  // Returns `undefined`, so `changingReply` keeps the Reply as it is.
}

function ending(outcome: ReplyOutcome) {
  return (reply: AssistantMessage): AssistantMessage => ({
    ...reply,
    outcome,
  });
}

/** A Reply still in progress, Stopped with what it said so far; any other Message as it is. */
function stoppingReply(message: Message): Message {
  return message.role === "assistant" && message.outcome.state === "replying"
    ? { ...message, outcome: { state: "stopped" } }
    : message;
}

/** Adds a Message, unless the Conversation is Archived. */
function adding(
  state: ChatState,
  conversationId: string,
  add: (conversation: Conversation) => Conversation,
): ChatState {
  const conversation = conversationIn(state, conversationId);
  if (conversation.lifecycle === "archived") {
    return state;
  }
  return withConversation(state, add(conversation));
}

/** Every Conversation the app holds, by Conversation ID. */
export type ChatState = ReadonlyMap<string, Conversation>;

export const initialChatState: ChatState = new Map();

/** The Conversation with this ID; one not seen yet is empty, active and idle. */
export function conversationIn(state: ChatState, id: string): Conversation {
  return state.get(id) ?? emptyConversation(id);
}

/**
 * Gives each Chat event its meaning. Pure. A Conversation it has not seen
 * starts empty, active and idle. `replyRequested` adds a Waiting Reply;
 * `replyStarted`, or any Part event for it, makes it Streaming. A
 * `featureCalled` adds its Feature Call Part whole, and `lookedUp` its Lookup
 * Part, as `partStarted` adds an empty one: only at the next index. Events
 * for a Reply that has ended, or for a Message or Part it does not hold,
 * leave state alone. An Archived Conversation takes no new Messages, and
 * Archiving it Stops any Reply in progress.
 */
export function chatReducer(state: ChatState, event: ChatEvent): ChatState {
  switch (event.type) {
    case "messageSent":
      return adding(state, event.conversationId, (conversation) => ({
        ...conversation,
        messages: [...conversation.messages, event.message],
      }));
    case "replyRequested":
      return adding(state, event.conversationId, (conversation) => ({
        ...conversation,
        status: "replying",
        messages: [
          ...conversation.messages,
          {
            id: event.messageId,
            role: "assistant",
            parts: [],
            createdAt: event.createdAt,
            outcome: { state: "replying", phase: "waiting" },
          },
        ],
      }));
    case "replyStarted":
      return changingReply(state, event, streaming(unchanged));
    case "partStarted":
      return changingReply(
        state,
        event,
        streaming(appending(event.index, emptyPart(event.kind))),
      );
    case "textDelta":
      return changingReply(
        state,
        event,
        streaming((reply) => {
          const part = reply.parts[event.index];
          // A delta fills a streamed Part, text or Thinking; never a Feature
          // Call or a Lookup, which come whole.
          return part?.kind === "text" || part?.kind === "thinking"
            ? {
                ...reply,
                parts: reply.parts.with(event.index, {
                  ...part,
                  text: part.text + event.text,
                }),
              }
            : undefined;
        }),
      );
    case "featureCalled":
      return changingReply(
        state,
        event,
        streaming(
          appending(event.index, {
            kind: "featureCall",
            name: event.name,
            args: event.args,
          }),
        ),
      );
    case "lookedUp":
      return changingReply(
        state,
        event,
        streaming(
          appending(event.index, {
            kind: "lookup",
            label: event.label,
            ok: event.ok,
            passages: event.passages,
          }),
        ),
      );
    case "partFinished":
      // Text Parts carry no state of their own to close; only the phase can
      // change.
      return changingReply(state, event, streaming(unchanged));
    case "replyFinished":
      return changingReply(state, event, ending({ state: "finished" }), true);
    case "replyStopped":
      return changingReply(state, event, ending({ state: "stopped" }), true);
    case "replyFailed":
      return changingReply(
        state,
        event,
        ending({ state: "failed", error: event.error }),
        true,
      );
    case "conversationArchived": {
      const conversation = conversationIn(state, event.conversationId);
      return withConversation(state, {
        ...conversation,
        messages: conversation.messages.map(stoppingReply),
        status: "idle",
        lifecycle: "archived",
      });
    }
    case "conversationUnarchived":
      return withConversation(state, {
        ...conversationIn(state, event.conversationId),
        lifecycle: "active",
      });
    default:
      // The compiler proves every event is handled; at runtime an unknown
      // event (say, from an older client) leaves state alone.
      event satisfies never;
      return state;
  }
}
