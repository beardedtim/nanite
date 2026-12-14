// The model loop: turns a Conversation into Model calls, and the Model's
// events into Reply chunks: its reasoning into Thinking Parts, its text into
// text Parts. The one tool, `search`, becomes a `search:start`
// Feature Call.
import { z } from "zod";
import type {
  Model,
  ModelEvent,
  ModelInput,
  ModelMessage,
  ModelTool,
  ModelToolCall,
} from "./model/model";
import type { Part, ReplyChunk, StreamedPartKind } from "./replies/wire";
import { systemPrompt } from "./systemPrompt";

/** A Reply makes at most this many Model calls. */
const maxModelCalls = 4;

const searchTool: ModelTool = {
  name: "search",
  description: "Open Search for the User with a query",
  parameters: {
    type: "object",
    properties: {
      query: {
        type: "string",
        minLength: 1,
        description: "What to search for",
      },
    },
    required: ["query"],
    additionalProperties: false,
  },
};

const searchArgumentsSchema = z.object({ query: z.string().trim().min(1) });

const searchOpened = "Search is open for the User with that query.";
const unreachable = "The model could not be reached.";

/** How one Model call ended. */
type CallEnd =
  | {
      readonly kind: "done";
      readonly text: string;
      readonly toolCalls: readonly ModelToolCall[];
    }
  | { readonly kind: "over" };

/** What running one tool call gives: the result the Model reads, and the Feature Call it makes, if any. */
interface ToolOutcome {
  readonly result: string;
  readonly query?: string;
}

/** What the Model reads of a Part. It does not read its own earlier Thinking. */
function asText(part: Part): string[] {
  switch (part.kind) {
    case "text":
      return [part.text];
    case "thinking":
      return [];
    case "featureCall":
      return [`(Opened ${part.name} with ${JSON.stringify(part.args)})`];
    default:
      return part satisfies never;
  }
}

/**
 * The Conversation as the Model reads it: every stored Message in order,
 * except the Reply being written and any Assistant Message with no Parts (an
 * empty trailing Assistant turn reads as prefill to OpenAI-style APIs).
 * Thinking is left out: the Model reads only what was said and done.
 */
function toModelMessages(
  history: readonly StoredMessage[],
  replyId: string,
): ModelMessage[] {
  return history
    .filter(
      (message) =>
        message.id !== replyId &&
        !(message.role === "assistant" && message.parts.length === 0),
    )
    .map((message) => {
      const text = message.parts.flatMap(asText).join("\n\n");
      return message.role === "user"
        ? { role: "user", text }
        : { role: "assistant", text, toolCalls: [] };
    });
}

function refused(reason: string): ToolOutcome {
  return { result: `That call was refused: ${reason}` };
}

function runTool(call: ModelToolCall): ToolOutcome {
  if (call.name !== searchTool.name) {
    return refused(`there is no tool named ${JSON.stringify(call.name)}.`);
  }
  let args: unknown;
  try {
    args = JSON.parse(call.arguments);
  } catch {
    return refused("its arguments are not JSON.");
  }
  const parsed = searchArgumentsSchema.safeParse(args);
  return parsed.success
    ? { result: searchOpened, query: parsed.data.query }
    : refused("`search` needs a non-empty `query`.");
}

/** A `failed` chunk with a short `detail` that holds no secret. */
function failed(detail: string): ReplyChunk {
  return { type: "failed", error: { kind: "unavailable", detail } };
}

/** What every Model call of one Reply shares. */
interface Run {
  readonly model: Model;
  readonly signal: AbortSignal;
  readonly log: Log;
}

/**
 * The text and tool calls of one Model call so far, and the kind of the Part
 * it is streaming into, if any.
 */
interface Collected {
  text: string;
  readonly toolCalls: ModelToolCall[];
  open: StreamedPartKind | undefined;
}

/** Opens a Part of `kind`, closing the one before it, unless one is open already. */
function* opening(
  kind: StreamedPartKind,
  collected: Collected,
): Generator<ReplyChunk, void> {
  if (collected.open === kind) {
    return;
  }
  if (collected.open !== undefined) {
    yield { type: "partFinished" };
  }
  collected.open = kind;
  yield { type: "partStarted", kind };
}

/**
 * Turns one Model event into chunks. Returns `over` when the Model failed,
 * `done` when it is done, and undefined to read on.
 */
function* onEvent(
  event: ModelEvent,
  collected: Collected,
  log: Log,
): Generator<ReplyChunk, "over" | "done" | undefined> {
  if (event.type === "done") {
    return "done";
  }
  if (event.type === "failed") {
    log("The model failed", event.detail);
    yield failed(event.detail);
    return "over";
  }
  if (event.type === "toolCall") {
    collected.toolCalls.push({
      id: event.id,
      name: event.name,
      arguments: event.arguments,
    });
  } else if (event.text !== "") {
    yield* opening(event.type === "text" ? "text" : "thinking", collected);
    if (event.type === "text") {
      collected.text += event.text;
    }
    yield { type: "textDelta", text: event.text };
  }
  return undefined;
}

/**
 * Streams one Model call's reasoning and text as Parts, a new one each time
 * it turns from one to the other, and collects its tool calls. It ends `over` when the Reply is over: the Model failed (a `failed`
 * chunk has been sent) or the signal aborted (nothing more is sent).
 */
async function* callModel(
  { model, signal, log }: Run,
  input: ModelInput,
): AsyncGenerator<ReplyChunk, CallEnd> {
  const collected: Collected = { text: "", toolCalls: [], open: undefined };
  try {
    for await (const event of model.complete(input, signal)) {
      const end = signal.aborted
        ? "over"
        : yield* onEvent(event, collected, log);
      if (end === "over") {
        return { kind: "over" };
      }
      if (end === "done") {
        break;
      }
    }
  } catch (cause) {
    if (signal.aborted) {
      return { kind: "over" };
    }
    log("The model failed", cause);
    yield failed(unreachable);
    return { kind: "over" };
  }
  if (signal.aborted) {
    return { kind: "over" };
  }
  if (collected.open !== undefined) {
    yield { type: "partFinished" };
  }
  return { kind: "done", text: collected.text, toolCalls: collected.toolCalls };
}

/** Runs the Model calls of one Reply, from call number `count`. */
async function* turn(
  run: Run,
  input: ModelInput,
  count: number,
): AsyncGenerator<ReplyChunk, void> {
  const end = yield* callModel(run, input);
  if (end.kind === "over") {
    return;
  }
  const results: ModelMessage[] = [];
  for (const toolCall of end.toolCalls) {
    const outcome = runTool(toolCall);
    if (outcome.query !== undefined) {
      yield {
        type: "featureCall",
        name: "search:start",
        args: { query: outcome.query },
      };
    }
    results.push({
      role: "tool",
      toolCallId: toolCall.id,
      text: outcome.result,
    });
  }
  if (results.length === 0 || count >= maxModelCalls) {
    yield { type: "finished" };
    return;
  }
  yield* turn(
    run,
    {
      ...input,
      messages: [
        ...input.messages,
        { role: "assistant", text: end.text, toolCalls: end.toolCalls },
        ...results,
      ],
    },
    count + 1,
  );
}

/** Where the service reports a failure the client only sees as `failed`. */
export type Log = (message: string, cause: unknown) => void;

/** A stored Message, as the loop reads it. */
export interface StoredMessage {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly parts: readonly Part[];
}

export interface ReplyLoop {
  readonly model: Model;
  /** Every stored Message of the Conversation, in order, the Reply's own row included. */
  readonly history: readonly StoredMessage[];
  /** The ID of the Assistant's Message being written. */
  readonly replyId: string;
  /** Aborts the Model call; nothing more is sent after it. */
  readonly signal: AbortSignal;
  readonly log: Log;
}

/**
 * The Reply's chunks after `started`: Thinking and text Parts, Feature Calls, and then
 * `finished` or `failed`. After at most 4 Model calls it ends `finished`,
 * still sending any Feature Call the last call made. When `signal` aborts, it
 * ends with nothing more.
 */
export function replyLoop({
  model,
  history,
  replyId,
  signal,
  log,
}: ReplyLoop): AsyncGenerator<ReplyChunk, void> {
  return turn(
    { model, signal, log },
    {
      systemPrompt,
      messages: toModelMessages(history, replyId),
      tools: [searchTool],
    },
    1,
  );
}
