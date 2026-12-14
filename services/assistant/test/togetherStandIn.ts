// A stand-in for Together AI's chat completions endpoint, as a `fetch`: it
// answers each request with the next scripted answer (an SSE stream, an error
// status or a network failure) and records what it received. No network.
import { aborted } from "./support";

function eventsOf(chunks: readonly unknown[]): string[] {
  return chunks.map((data) => `data: ${JSON.stringify(data)}\n\n`);
}

function eventStream(body: ReadableStream<Uint8Array>): Response {
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

/** The model ID the tests configure. */
export const modelId = "zai-org/GLM-5.3-Flash";

/** What the stand-in received: one request to Together. */
export interface Received {
  readonly url: string;
  readonly method: string;
  readonly authorization: string | null;
  readonly body: Record<string, unknown>;
}

/** How the stand-in answers one request, given the request's signal. */
export type Answer = (signal: AbortSignal | null) => Response;

export type Fetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

// biome-ignore-start lint/style/useNamingConvention: Together's wire format.
/** One `chat.completion.chunk` whose first choice carries `delta`. */
export function chunk(delta: Record<string, unknown>): unknown {
  return {
    id: "chatcmpl-test",
    object: "chat.completion.chunk",
    created: 1_797_000_000,
    model: modelId,
    choices: [{ index: 0, delta, finish_reason: null }],
  };
}

/** A chunk with `content`, and reasoning in the field some providers name `reasoning_content`. */
export function reasonsAs(reasoning: string | null, content: string): unknown {
  return chunk({ reasoning_content: reasoning, content });
}

/** The first fragment of the tool call at `index`: its ID and name, no arguments yet. */
export function callStarts(index: number, id: string, name: string): unknown {
  return chunk({
    tool_calls: [
      { index, id, type: "function", function: { name, arguments: "" } },
    ],
  });
}

/** A later fragment of the tool call at `index`: more of its arguments. */
export function callContinues(index: number, args: string): unknown {
  return chunk({ tool_calls: [{ index, function: { arguments: args } }] });
}

/** The Assistant's turn as Together should receive it: its text and one tool call. */
export function assistantCalled(
  content: string,
  call: { readonly id: string; readonly name: string; readonly args: string },
): unknown {
  return {
    role: "assistant",
    content,
    tool_calls: [
      {
        id: call.id,
        type: "function",
        function: { name: call.name, arguments: call.args },
      },
    ],
  };
}

/** A tool result as Together should receive it. */
export function toolResult(id: string, content: string): unknown {
  return { role: "tool", tool_call_id: id, content };
}
// biome-ignore-end lint/style/useNamingConvention: Together's wire format.

/** A 200 `text/event-stream` of `chunks`, each event sent apart, ending `[DONE]`. */
export function streams(...chunks: readonly unknown[]): Answer {
  return () => {
    const events = [...eventsOf(chunks), "data: [DONE]\n\n"];
    const encoder = new TextEncoder();
    return eventStream(
      new ReadableStream({
        start(controller) {
          for (const event of events) {
            controller.enqueue(encoder.encode(event));
          }
          controller.close();
        },
      }),
    );
  };
}

/** `chunks`, then nothing more until the request aborts, when the body errors as `fetch`'s does. */
export function streamsThenWaits(...chunks: readonly unknown[]): Answer {
  return (signal) => {
    const encoder = new TextEncoder();
    return eventStream(
      new ReadableStream({
        async start(controller) {
          for (const event of eventsOf(chunks)) {
            controller.enqueue(encoder.encode(event));
          }
          if (signal !== null) {
            await aborted(signal);
            controller.error(signal.reason);
          }
        },
      }),
    );
  };
}

/** A non-2xx answer whose error message echoes `key`, as some providers do. */
export function answers(status: number, key: string): Answer {
  return () =>
    Response.json(
      {
        error: {
          message: `Request with key ${key} failed.`,
          type: "invalid_request_error",
          code: status,
        },
      },
      { status },
    );
}

/** What `fetch` throws when the host cannot be reached. */
export const unreachable: Answer = () => {
  throw new TypeError("fetch failed");
};

/** A stand-in `fetch` that answers each request with the next of `script`, and records what it received. */
export function together(...script: readonly Answer[]): {
  readonly fetch: Fetch;
  readonly received: Received[];
} {
  const received: Received[] = [];
  return {
    received,
    fetch: async (input, init) => {
      const request = new Request(input, init);
      received.push({
        url: request.url,
        method: request.method,
        authorization: request.headers.get("authorization"),
        body: (await request.json()) as Record<string, unknown>,
      });
      const answer = script[received.length - 1];
      if (answer === undefined) {
        throw new Error(`No answer scripted for request ${received.length}.`);
      }
      return answer(init?.signal ?? null);
    },
  };
}
