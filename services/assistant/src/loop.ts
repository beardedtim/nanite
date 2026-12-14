// The model loop: turns a Conversation into Model calls, and the Model's
// events into Reply chunks: its reasoning into Thinking Parts, its text into
// text Parts. Each tool call runs one of the Reply's tools, which may add
// chunks of its own, such as `open_search`'s `search:start` Feature Call or a
// library tool's Lookup.
import type {
  Model,
  ModelEvent,
  ModelInput,
  ModelMessage,
  ModelToolCall,
} from "./model/model";
import type { Part, ReplyChunk, StreamedPartKind } from "./replies/wire";
import type { ReplyTool, ToolOutcome } from "./replyTool";

/** A Reply makes at most this many Model calls. */
const maxModelCalls = 8;

/** The Model reads at most this many of a past Lookup's Passages, the last ones. */
const pastLookupPassages = 20;

const unreachable = "The model could not be reached.";

/** How one Model call ended. */
type CallEnd =
  | {
      readonly kind: "done";
      readonly text: string;
      readonly toolCalls: readonly ModelToolCall[];
    }
  | { readonly kind: "over" };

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

/** What the Model reads of a Part. It does not read its own earlier Thinking. */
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
  return { result: `That call was refused: ${reason}`, chunks: [] };
}

/** Runs one tool call with the tool it names, or refuses it. */
async function runTool(
  call: ModelToolCall,
  tools: readonly ReplyTool[],
  signal: AbortSignal,
): Promise<ToolOutcome> {
  const tool = tools.find((each) => each.offer.name === call.name);
  if (tool === undefined) {
    return refused(`there is no tool named ${JSON.stringify(call.name)}.`);
  }
  let args: unknown;
  try {
    args = JSON.parse(call.arguments);
  } catch {
    return refused("its arguments are not JSON.");
  }
  return await tool.run(args, signal);
}

/** A `failed` chunk with a short `detail` that holds no secret. */
function failed(detail: string): ReplyChunk {
  return { type: "failed", error: { kind: "unavailable", detail } };
}

/** What every Model call of one Reply shares. */
interface Run {
  readonly model: Model;
  /** The tools the Model is offered, and runs. */
  readonly tools: readonly ReplyTool[];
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

/**
 * Runs `calls` in order, each with the tool it names, sending the chunks it
 * adds and collecting the result the Model reads in `results`. Returns false
 * when the signal aborted: nothing more is sent.
 */
async function* runCalls(
  run: Run,
  calls: readonly ModelToolCall[],
  results: ModelMessage[],
): AsyncGenerator<ReplyChunk, boolean> {
  const [call, ...rest] = calls;
  if (call === undefined) {
    return true;
  }
  const outcome = await runTool(call, run.tools, run.signal);
  if (run.signal.aborted) {
    return false;
  }
  yield* outcome.chunks;
  results.push({ role: "tool", toolCallId: call.id, text: outcome.result });
  return yield* runCalls(run, rest, results);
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
  if (!(yield* runCalls(run, end.toolCalls, results))) {
    return;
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
  /** What the Model is told before the Conversation. */
  readonly systemPrompt: string;
  /** The tools the Model is offered in this Reply. */
  readonly tools: readonly ReplyTool[];
  /** Every stored Message of the Conversation, in order, the Reply's own row included. */
  readonly history: readonly StoredMessage[];
  /** The ID of the Assistant's Message being written. */
  readonly replyId: string;
  /** Aborts the Model call; nothing more is sent after it. */
  readonly signal: AbortSignal;
  readonly log: Log;
}

/**
 * The Reply's chunks after `started`: Thinking and text Parts, Feature Calls,
 * Lookups, and then `finished` or `failed`. After at most 8 Model calls it
 * ends `finished`, still sending any Feature Call or Lookup the last call made. When `signal` aborts, it
 * ends with nothing more.
 */
export function replyLoop({
  model,
  systemPrompt,
  tools,
  history,
  replyId,
  signal,
  log,
}: ReplyLoop): AsyncGenerator<ReplyChunk, void> {
  return turn(
    { model, tools, signal, log },
    {
      systemPrompt,
      messages: toModelMessages(history, replyId),
      tools: tools.map((tool) => tool.offer),
    },
    1,
  );
}
