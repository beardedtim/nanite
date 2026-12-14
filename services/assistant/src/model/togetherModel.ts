// The Model on Together AI's OpenAI-compatible chat completions API, through
// the `openai` package. It streams reasoning and text as they come, and each
// tool call whole at the end.
import { inspect } from "node:util";
import { APIConnectionError, APIError, OpenAI } from "openai";
import { z } from "zod";
import type { Log } from "../loop";
import type {
  Model,
  ModelEvent,
  ModelInput,
  ModelMessage,
  ModelToolCall,
} from "./model";

type ChatCompletionChunk = OpenAI.Chat.ChatCompletionChunk;
type ChatCompletionMessageParam = OpenAI.Chat.ChatCompletionMessageParam;
type ChatCompletionTool = OpenAI.Chat.ChatCompletionTool;
type ClientOptions = NonNullable<ConstructorParameters<typeof OpenAI>[0]>;

/** What `fetch` the client calls; tests pass a stand-in. */
type Fetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

const unauthorized = 401;
const tooManyRequests = 429;

const unreachable = "Together AI could not be reached.";

// biome-ignore-start lint/style/useNamingConvention: the `openai` package's field names.
function toMessage(message: ModelMessage): ChatCompletionMessageParam {
  if (message.role === "user") {
    return { role: "user", content: message.text };
  }
  if (message.role === "tool") {
    return {
      role: "tool",
      tool_call_id: message.toolCallId,
      content: message.text,
    };
  }
  if (message.toolCalls.length === 0) {
    return { role: "assistant", content: message.text };
  }
  return {
    role: "assistant",
    content: message.text === "" ? null : message.text,
    tool_calls: message.toolCalls.map((call) => ({
      id: call.id,
      type: "function",
      function: { name: call.name, arguments: call.arguments },
    })),
  };
}

/**
 * The reasoning a chunk's delta may carry. The `openai` package does not type
 * it: Together sends it as `reasoning`, and some providers as
 * `reasoning_content`.
 */
const reasoningDeltaSchema = z.object({
  reasoning: z.string().nullish(),
  reasoning_content: z.string().nullish(),
});

/**
 * One request per call, never retried, so a failed call fails the Reply at
 * once. Nothing from an OpenAI setup in the environment reaches Together, and
 * the client logs nothing itself: the service logs the cause, without the key.
 */
function clientOptions(options: TogetherModelOptions): ClientOptions {
  return {
    apiKey: options.apiKey,
    baseURL: options.baseUrl,
    maxRetries: 0,
    organization: null,
    project: null,
    webhookSecret: null,
    logLevel: "off",
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
  };
}
// biome-ignore-end lint/style/useNamingConvention: the `openai` package's field names.

function toTools(input: ModelInput): ChatCompletionTool[] {
  return input.tools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: { ...tool.parameters },
    },
  }));
}

/** The short detail a client sees for a failed call: no key, no body. */
function failureDetail(error: unknown): string {
  if (
    error instanceof APIConnectionError ||
    !(error instanceof APIError) ||
    error.status === undefined
  ) {
    return unreachable;
  }
  if (error.status === unauthorized) {
    return "Together AI refused the API key.";
  }
  if (error.status === tooManyRequests) {
    return "Together AI is rate-limiting this key.";
  }
  return `Together AI answered ${error.status}.`;
}

/**
 * `cause` as it can be logged. Should Together echo the key back anywhere in
 * it, the cause is cut down to its name, message and stack, with the key
 * taken out of each.
 */
function withoutKey(cause: unknown, apiKey: string): unknown {
  if (!inspect(cause).includes(apiKey)) {
    return cause;
  }
  const scrub = (text: string): string =>
    text.replaceAll(apiKey, "<TOGETHER_API_KEY>");
  if (!(cause instanceof Error)) {
    return scrub(inspect(cause));
  }
  const scrubbed = new Error(scrub(cause.message));
  scrubbed.name = cause.name;
  scrubbed.stack = scrub(cause.stack ?? "");
  return scrubbed;
}

/** A tool call so far: Together streams it in fragments that share an `index`. */
interface Fragments {
  id: string;
  name: string;
  arguments: string;
}

/** The reasoning in one chunk, or "" when it has none. */
function reasoningIn(chunk: ChatCompletionChunk): string {
  const delta = reasoningDeltaSchema.safeParse(chunk.choices[0]?.delta);
  if (!delta.success) {
    return "";
  }
  return delta.data.reasoning ?? delta.data.reasoning_content ?? "";
}

/** Adds one chunk's tool-call fragments to `calls`, by index. */
function join(chunk: ChatCompletionChunk, calls: Map<number, Fragments>): void {
  for (const fragment of chunk.choices[0]?.delta.tool_calls ?? []) {
    const call = calls.get(fragment.index) ?? {
      id: "",
      name: "",
      arguments: "",
    };
    call.id ||= fragment.id ?? "";
    call.name ||= fragment.function?.name ?? "";
    call.arguments += fragment.function?.arguments ?? "";
    calls.set(fragment.index, call);
  }
}

function wholeCalls(calls: Map<number, Fragments>): ModelToolCall[] {
  return [...calls.entries()]
    .sort(([left], [right]) => left - right)
    .map(([, call]) => call);
}

async function* complete(
  client: OpenAI,
  options: TogetherModelOptions,
  input: ModelInput,
  signal: AbortSignal,
): AsyncGenerator<ModelEvent, void> {
  const calls = new Map<number, Fragments>();
  try {
    const stream = await client.chat.completions.create(
      {
        model: options.model,
        stream: true,
        messages: [
          { role: "system", content: input.systemPrompt },
          ...input.messages.map(toMessage),
        ],
        tools: toTools(input),
      },
      { signal },
    );
    for await (const chunk of stream) {
      // Only reasoning, `content` and `tool_calls` count; any other field is
      // ignored. A model reasons before it says what it concluded.
      const reasoning = reasoningIn(chunk);
      if (reasoning !== "") {
        yield { type: "reasoning", text: reasoning };
      }
      const text = chunk.choices[0]?.delta.content;
      if (typeof text === "string" && text !== "") {
        yield { type: "text", text };
      }
      join(chunk, calls);
    }
  } catch (error) {
    if (signal.aborted) {
      return;
    }
    options.log(
      "The Together AI call failed",
      withoutKey(error, options.apiKey),
    );
    yield { type: "failed", detail: failureDetail(error) };
    return;
  }
  if (signal.aborted) {
    return;
  }
  for (const call of wholeCalls(calls)) {
    yield { type: "toolCall", ...call };
  }
  yield { type: "done" };
}

export interface TogetherModelOptions {
  /** The Together AI key. Sent only as the `Authorization` header; never printed or logged. */
  readonly apiKey: string;
  /** Where Together AI's OpenAI-compatible API is, such as `https://api.together.ai/v1`. */
  readonly baseUrl: string;
  /** The Together AI model ID, such as `zai-org/GLM-5.3-Flash`. */
  readonly model: string;
  /** Where the cause of a failed call goes, with the key taken out. */
  readonly log: Log;
  /** The `fetch` to call. Default: the global one. */
  readonly fetch?: Fetch;
}

/**
 * The Model on Together AI. One request per call, never retried: a failed
 * call fails the Reply at once, with a short detail (401, 429, another
 * status, or no answer). An abort ends the stream quietly.
 */
export function createTogetherModel(options: TogetherModelOptions): Model {
  const client = new OpenAI(clientOptions(options));
  return {
    describe: `${options.model} on Together AI`,
    complete: (input, signal) => complete(client, options, input, signal),
  };
}
