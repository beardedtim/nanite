// The Conversation as the Model reads it again: each stored Message as
// Model messages. A Feature Call one of the Reply's tools made is read as
// that tool's call and its result; every other Part is read as text.
import type { ModelMessage, ModelToolCall } from "./model/model";
import type { Part } from "./replies/wire";
import type { ReplyTool } from "./replyTool";

/** The Model reads at most this many of a past Lookup's Passages, the last ones. */
const pastLookupPassages = 20;

/**
 * A past Lookup as one line, with the Passages it returned, so a follow-up
 * can cite or read one again without searching again.
 */
function lookupLine(part: Extract<Part, { kind: "lookup" }>): string {
  const passages = part.passages
    .slice(-pastLookupPassages)
    .map(({ where, id }) => `${where} = ${id}`);
  return passages.length === 0
    ? `(Looked up: ${part.label}.)`
    : `(Looked up: ${part.label}. Passages: ${passages.join("; ")})`;
}

/**
 * What the Model reads of a Part it did not call a tool for. It does not read
 * its own earlier Thinking. A Feature Call reaches here only when none of the
 * Reply's tools made it.
 */
function asText(part: Part): string[] {
  switch (part.kind) {
    case "text":
      return [part.text];
    case "thinking":
      return [];
    case "featureCall":
      return [`(Opened ${part.name} with ${JSON.stringify(part.args)})`];
    case "lookup":
      return [lookupLine(part)];
    default:
      return part satisfies never;
  }
}

/** A past call one of the Reply's tools made, and its result. */
interface Replayed {
  readonly call: ModelToolCall;
  readonly result: string;
}

/** The call one of `tools` made for a Feature Call Part, with an ID from the Part's place. */
function replayed(
  part: Part,
  id: string,
  tools: readonly ReplyTool[],
): Replayed | undefined {
  if (part.kind !== "featureCall") {
    return undefined;
  }
  for (const tool of tools) {
    const call = tool.replay?.(part);
    if (call !== undefined) {
      return {
        call: { id, name: tool.offer.name, arguments: call.arguments },
        result: call.result,
      };
    }
  }
  return undefined;
}

/**
 * An Assistant Message as the Model reads it: its text up to each run of
 * Feature Calls, with those calls, then their results, then on. So the Model
 * reads a Search it opened as a call it made, and never sees one as text it
 * could write instead of calling the tool.
 */
function assistantTurns(
  message: StoredMessage,
  tools: readonly ReplyTool[],
): ModelMessage[] {
  const turns: ModelMessage[] = [];
  let texts: string[] = [];
  let calls: Replayed[] = [];
  const flush = (): void => {
    turns.push({
      role: "assistant",
      text: texts.join("\n\n"),
      toolCalls: calls.map(({ call }) => call),
    });
    for (const { call, result } of calls) {
      turns.push({ role: "tool", toolCallId: call.id, text: result });
    }
    texts = [];
    calls = [];
  };
  for (const [index, part] of message.parts.entries()) {
    const call = replayed(part, `${message.id}-${index}`, tools);
    if (call === undefined) {
      const text = asText(part);
      if (text.length > 0 && calls.length > 0) {
        flush();
      }
      texts.push(...text);
    } else {
      calls.push(call);
    }
  }
  if (turns.length === 0 || texts.length > 0 || calls.length > 0) {
    flush();
  }
  return turns;
}

/** A stored Message, as the loop reads it. */
export interface StoredMessage {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly parts: readonly Part[];
}

/**
 * The Conversation as the Model reads it: every stored Message in order,
 * except the Reply being written and any Assistant Message with no Parts (an
 * empty trailing Assistant turn reads as prefill to OpenAI-style APIs).
 * Thinking is left out: the Model reads only what was said and done.
 */
export function toModelMessages(
  history: readonly StoredMessage[],
  replyId: string,
  tools: readonly ReplyTool[],
): ModelMessage[] {
  return history
    .filter(
      (message) =>
        message.id !== replyId &&
        !(message.role === "assistant" && message.parts.length === 0),
    )
    .flatMap((message): ModelMessage[] =>
      message.role === "user"
        ? [{ role: "user", text: message.parts.flatMap(asText).join("\n\n") }]
        : assistantTurns(message, tools),
    );
}
