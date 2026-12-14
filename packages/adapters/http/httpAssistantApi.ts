import type {
  AssistantApi,
  ReplyChunk,
  ReplyRequest,
  StreamedPartKind,
} from "@nanite/use-cases";
import { z } from "zod";
import type { AccessTokenSource } from "../shared/accessToken";
import { apiRoot, describeCause, errorText } from "./responses";

const lineBreak = "\n";

/**
 * Every Part kind this app knows to stream in; the `Record` type fails to
 * compile when the use-cases add one.
 */
const streamedPartKinds: Readonly<Record<StreamedPartKind, true>> = {
  text: true,
  thinking: true,
};

function isStreamedPartKind(kind: string): kind is StreamedPartKind {
  return Object.hasOwn(streamedPartKinds, kind);
}

/** A `partStarted` of a kind this app does not know: it and its deltas are dropped. */
const unknownPart = "unknownPart";

/** What one line holds: a chunk, or the start of a Part this app does not know. */
type Read = ReplyChunk | typeof unknownPart;

/**
 * Each chunk this app knows, as one NDJSON line of the API's answer. Fields
 * the schema does not name are ignored. A Part of a kind this app does not
 * know reads as `unknownPart`, so a newer service's Parts do not break an
 * older app.
 */
const chunkSchemas: Readonly<Record<ReplyChunk["type"], z.ZodType<Read>>> = {
  started: z.object({ type: z.literal("started") }),
  partStarted: z
    .object({ type: z.literal("partStarted"), kind: z.string() })
    .transform(({ kind }): Read =>
      isStreamedPartKind(kind) ? { type: "partStarted", kind } : unknownPart,
    ),
  textDelta: z.object({ type: z.literal("textDelta"), text: z.string() }),
  partFinished: z.object({ type: z.literal("partFinished") }),
  // `sendMessage` checks the name and the arguments; a JSON object is enough
  // here.
  featureCall: z.object({
    type: z.literal("featureCall"),
    name: z.string(),
    args: z.record(z.string(), z.unknown()),
  }),
  // Whole, never streamed. `sendMessage` checks it again as a Lookup Part.
  lookup: z.object({
    type: z.literal("lookup"),
    label: z.string(),
    ok: z.boolean(),
    passages: z.array(
      z.object({ collectionId: z.string(), id: z.string(), where: z.string() }),
    ),
  }),
  finished: z.object({ type: z.literal("finished") }),
  failed: z.object({
    type: z.literal("failed"),
    error: z.object({ kind: z.literal("unavailable"), detail: z.string() }),
  }),
};

/** What every line must be, before its `type` picks its schema. */
const typedLineSchema = z.object({ type: z.string() });

function isKnownType(type: string): type is ReplyChunk["type"] {
  return Object.hasOwn(chunkSchemas, type);
}

function failed(detail: string): ReplyChunk {
  return { type: "failed", error: { kind: "unavailable", detail } };
}

function isLast(chunk: ReplyChunk): boolean {
  return chunk.type === "finished" || chunk.type === "failed";
}

/**
 * The chunk one line holds; a `failed` chunk naming the problem when the line
 * cannot be read; undefined for a chunk of a type this app does not know.
 */
function chunkFrom(line: string, request: string): Read | undefined {
  const cannotRead = `${request} sent a line this app cannot read as a Reply chunk`;
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return failed(`${cannotRead}: the line is not JSON.`);
  }
  const typed = typedLineSchema.safeParse(value);
  if (!typed.success) {
    return failed(`${cannotRead}:\n${z.prettifyError(typed.error)}`);
  }
  // A newer service may send chunks this app does not know yet.
  if (!isKnownType(typed.data.type)) {
    return undefined;
  }
  const chunk = chunkSchemas[typed.data.type].safeParse(value);
  return chunk.success
    ? chunk.data
    : failed(`${cannotRead}:\n${z.prettifyError(chunk.error)}`);
}

/** The complete lines in `text`, and what is left after the last line break. */
function splitLines(text: string): {
  readonly lines: readonly string[];
  readonly rest: string;
} {
  const lines = text.split(lineBreak);
  const rest = lines.pop() ?? "";
  return { lines, rest };
}

/** Lets go of a body this adapter will not read. */
async function discard(response: Response): Promise<void> {
  await response.body?.cancel().catch(() => undefined);
}

/** The reads of `reader`, as something `for await` can walk. */
function readsOf(
  reader: ReadableStreamDefaultReader<Uint8Array>,
): AsyncIterable<Uint8Array, Uint8Array | undefined> {
  return { [Symbol.asyncIterator]: () => ({ next: () => reader.read() }) };
}

/** Whether the stream is inside a Part of a kind this app does not know. */
interface Skipping {
  skipping: boolean;
}

/**
 * The chunk to pass on for `read`, or undefined to drop it. A Part of a kind
 * this app does not know is dropped with its deltas and its `partFinished`;
 * any other chunk ends it, as `sendMessage` does.
 */
function shown(
  read: Read | undefined,
  state: Skipping,
): ReplyChunk | undefined {
  if (read === undefined) {
    return undefined;
  }
  if (read === unknownPart) {
    state.skipping = true;
    return undefined;
  }
  if (state.skipping && read.type === "textDelta") {
    return undefined;
  }
  const wasSkipping = state.skipping;
  state.skipping = false;
  return wasSkipping && read.type === "partFinished" ? undefined : read;
}

/**
 * Yields the chunk on each of `lines`, skipping blank lines, chunks of types
 * this app does not know, and Parts of kinds it does not know. Returns true
 * when the stream is over: after `finished` or `failed`, or once `signal` has
 * aborted.
 */
function* chunksOn(
  lines: readonly string[],
  request: string,
  signal: AbortSignal,
  state: Skipping,
): Generator<ReplyChunk, boolean> {
  for (const line of lines) {
    const chunk = shown(
      line.trim() === "" ? undefined : chunkFrom(line, request),
      state,
    );
    if (signal.aborted) {
      return true;
    }
    if (chunk !== undefined) {
      yield chunk;
      if (signal.aborted || isLast(chunk)) {
        return true;
      }
    }
  }
  return signal.aborted;
}

/**
 * The chunks in an NDJSON body, up to and including `finished` or `failed`.
 * A body that fails while it is read ends with `failed`; one that ends early
 * just ends. Text after the last line break counts as a last line. Once
 * `signal` aborts, it returns at once with nothing more, cancelling the read.
 */
async function* chunksIn(
  body: ReadableStream<Uint8Array>,
  request: string,
  signal: AbortSignal,
): AsyncGenerator<ReplyChunk, void> {
  const reader = body.getReader();
  // A read in progress ends (`done`) when the reader is cancelled.
  const cancel = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener("abort", cancel, { once: true });
  const decoder = new TextDecoder();
  const state: Skipping = { skipping: false };
  let buffered = "";
  try {
    try {
      for await (const bytes of readsOf(reader)) {
        const { lines, rest } = splitLines(
          buffered + decoder.decode(bytes, { stream: true }),
        );
        buffered = rest;
        if (yield* chunksOn(lines, request, signal, state)) {
          return;
        }
      }
    } catch (cause) {
      if (!signal.aborted) {
        yield failed(`${request} could not be read: ${describeCause(cause)}`);
      }
      return;
    }
    yield* chunksOn([buffered + decoder.decode()], request, signal, state);
  } finally {
    signal.removeEventListener("abort", cancel);
    await reader.cancel().catch(() => undefined);
  }
}

/** The Reply for `request`, from the API's replies route. */
async function* replyFrom(
  options: Required<HttpAssistantOptions>,
  request: ReplyRequest,
  signal: AbortSignal,
): AsyncGenerator<ReplyChunk, void> {
  const path = `/v0/conversations/${encodeURIComponent(request.conversationId)}/replies`;
  const sent = `POST ${path}`;
  const token = await options.accessToken();
  if (signal.aborted) {
    return;
  }
  if (token === undefined) {
    yield failed(`${sent} was not sent: there is no access token.`);
    return;
  }
  // Called on its own: the browser's `fetch` refuses any `this` but the window.
  const send = options.fetch;
  let response: Response;
  try {
    response = await send(`${apiRoot(options.baseUrl)}${path}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        replyId: request.replyId,
        message: request.message,
        // The wire says `null` for no Message before; JSON drops `undefined`.
        previous: request.previous ?? null,
      }),
      signal,
    });
  } catch (cause) {
    if (!signal.aborted) {
      yield failed(`${sent} could not be sent: ${describeCause(cause)}`);
    }
    return;
  }
  if (signal.aborted) {
    await discard(response);
    return;
  }
  if (!response.ok) {
    const error = await errorText(response);
    if (!signal.aborted) {
      yield failed(`${sent} failed with ${response.status}: ${error}`);
    }
    return;
  }
  // A 2xx with no body is a Reply cut off before it began.
  if (response.body !== null) {
    yield* chunksIn(response.body, sent, signal);
  }
}

export interface HttpAssistantOptions {
  /** Where the API is served, e.g. "/api" or "http://localhost:8787". */
  readonly baseUrl: string;
  /** The signed-in User's access token, sent as a Bearer token. */
  readonly accessToken: AccessTokenSource;
  /** Defaults to the global `fetch`; tests route it into the API in-process. */
  readonly fetch?: typeof fetch;
}

/**
 * The Assistant, reached through the API service (`services/api`) at
 * `POST /v0/conversations/:conversationId/replies`, with the access token as
 * a Bearer token. The API checks the token and passes the request on to the
 * Assistant service, which streams the Reply back as NDJSON, one
 * `ReplyChunk` per line.
 *
 * - Each line is checked against its chunk's schema. A chunk of a type this
 *   app does not know is skipped, and so is a Part of a kind it does not know,
 *   with its deltas and its `partFinished`, so a newer service does not break
 *   an older app. The stream stops after `finished` or `failed`.
 * - Every expected failure ends the stream with one `failed` chunk, its error
 *   `unavailable`, with a `detail` naming what happened: no access token
 *   (nothing is sent), a request `fetch` cannot send, a non-2xx status (with
 *   the API's `error` text), a line that is not JSON or fails its schema, and
 *   a body that fails while it is read.
 * - A body that ends with no `finished` or `failed` just ends: the Reply was
 *   cut off.
 * - When `signal` aborts, at any point, the stream returns with no further
 *   chunk and never rejects.
 */
export function createHttpAssistantApi({
  baseUrl,
  accessToken,
  fetch: send = fetch,
}: HttpAssistantOptions): AssistantApi {
  const options = { baseUrl, accessToken, fetch: send };
  return {
    reply: (request, signal) => replyFrom(options, request, signal),
  };
}
