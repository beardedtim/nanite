// Helpers for the tests of the replies route.
import { Pool } from "pg";
import { createApi } from "../src/api";
import { fakeSoren } from "./soren";
import { signToken, verifier } from "./tokens";

type Api = ReturnType<typeof createApi>;
type Assistant = Parameters<typeof createApi>[0]["assistant"];
type Soren = Parameters<typeof createApi>[0]["soren"];

const ok = 200;

// The route never reaches the database, and a `pg` pool connects on its
// first query, so this pool never opens a connection.
const neverUsed = new Pool({
  connectionString: "postgres://nobody@localhost:1/nowhere",
});

function ignoreLog(): void {
  // No test reads what the API logs.
}

/**
 * The API, accepting the tests' tokens, on the stand-in Assistant
 * `assistant`, and a stand-in Soren (by default, the fake whose sources are
 * `collections`).
 */
export function apiWith(
  assistant: Assistant,
  options: {
    readonly soren?: Soren;
    readonly sorenTimeLimitMs?: number;
  } = {},
): Api {
  return createApi({
    pool: neverUsed,
    log: ignoreLog,
    verifyToken: verifier(),
    assistant,
    soren: options.soren ?? fakeSoren().soren,
    ...(options.sorenTimeLimitMs === undefined
      ? {}
      : { sorenTimeLimitMs: options.sorenTimeLimitMs }),
  });
}

/** What reached the stand-in Assistant service. */
export interface Received {
  readonly method: string;
  readonly path: string;
  readonly contentType: string | null;
  readonly body: unknown;
  readonly signal: AbortSignal;
}

/** A stand-in Assistant service that records each request and answers with `answer()`. */
export function recordingAssistant(answer: () => Response): {
  readonly assistant: Assistant;
  readonly received: Received[];
} {
  const received: Received[] = [];
  const assistant: Assistant = async (request) => {
    received.push({
      method: request.method,
      path: new URL(request.url).pathname,
      contentType: request.headers.get("content-type"),
      body: await request.json(),
      signal: request.signal,
    });
    return answer();
  };
  return { assistant, received };
}

/** The User's new Message, as the browser sends it. */
export const message = {
  id: "message-2",
  role: "user",
  parts: [{ type: "text", text: "What is grace?" }],
  createdAt: "2026-12-13T09:01:00.000Z",
};
/** The Message before it: a Stopped Reply. */
export const previous = {
  id: "message-1",
  role: "assistant",
  parts: [{ type: "text", text: "Hello" }],
  createdAt: "2026-12-13T09:00:00.000Z",
  outcome: "stopped",
};
/** A Reply request in a new Conversation. */
export const replyRequest = { replyId: "reply-1", message, previous: null };

export const encoder = new TextEncoder();
export const started = '{"type":"started"}\n';
export const finished = '{"type":"finished"}\n';
export const ndjson = "application/x-ndjson";

/** A 200 whose body is `body`, as NDJSON. */
export function ndjsonResponse(
  body: string | ReadableStream<Uint8Array>,
): Response {
  return new Response(body, {
    status: ok,
    headers: { "content-type": ndjson },
  });
}

export interface PostOptions {
  /** The access token, or undefined for none (by default, a valid one). */
  readonly token?: string | undefined;
  readonly signal?: AbortSignal;
  /** The Conversation ID as it appears in the path (by default, `c1`). */
  readonly conversationId?: string;
}

/** `POST`s `body` to the replies route as JSON. */
export async function post(
  api: Api,
  body: string,
  options: PostOptions = {},
): Promise<Response> {
  const token = "token" in options ? options.token : await signToken();
  const conversationId = options.conversationId ?? "c1";
  return await api.request(`/v0/conversations/${conversationId}/replies`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
    },
    body,
    ...(options.signal === undefined ? {} : { signal: options.signal }),
  });
}
