// Test support for the Assistant service: Reply requests, reading the NDJSON
// stream, the rows a Reply left, and Models that play a script and record
// what each call read.
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { vi } from "vitest";
import { createAssistant } from "../src/assistant";
import { createFakeModel } from "../src/model/fakeModel";
import type { Model, ModelEvent, ModelInput } from "../src/model/model";

const createdAt = "2026-12-13T00:00:00.000Z";

function isReplying(outcome: unknown): boolean {
  return (
    typeof outcome === "object" &&
    outcome !== null &&
    "state" in outcome &&
    outcome.state === "replying"
  );
}

/** A `log` that does nothing: no test asserts on what the service logs. */
export function quiet(): void {
  // Nothing to record.
}

export type App = ReturnType<typeof createAssistant>;

/** The service on `pool`, with `model` (by default, the fake with no waits). */
export function assistantOn(
  pool: Pool,
  model: Model = createFakeModel({ startWaitMs: 0, wordWaitMs: 0 }),
): App {
  return createAssistant({ pool, model, log: quiet });
}

/** A fresh ID with a readable prefix. */
export function newId(prefix: string): string {
  return `${prefix}-${randomUUID()}`;
}

export interface UserMessage {
  readonly id: string;
  readonly role: "user";
  readonly parts: readonly { kind: "text"; text: string }[];
  readonly createdAt: string;
}

export function userMessage(text: string, id = newId("m")): UserMessage {
  return { id, role: "user", parts: [{ kind: "text", text }], createdAt };
}

export function assistantMessage(
  id: string,
  parts: readonly unknown[],
  outcome: unknown,
): unknown {
  return { id, role: "assistant", parts, outcome, createdAt };
}

export interface Envelope {
  readonly userId: string;
  readonly conversationId: string;
  readonly replyId: string;
  readonly message: UserMessage;
  readonly previous: unknown;
  /** The Collections the API sends; left out, as an older API does, unless set. */
  readonly collections?: unknown;
}

/** A Reply request from alice, saying `text`, in a new Conversation unless `overrides` say otherwise. */
export function envelope(
  text: string,
  overrides: Partial<Envelope> = {},
): Envelope {
  return {
    userId: "alice",
    conversationId: newId("c"),
    replyId: newId("r"),
    message: userMessage(text),
    previous: null,
    ...overrides,
  };
}

/** `POST /v0/replies` with `body` as JSON. */
export async function postReply(
  app: App,
  body: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  return await app.request("/v0/replies", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    ...(signal === undefined ? {} : { signal }),
  });
}

/** Every chunk of an NDJSON body, read to its end. */
export async function chunksOf(response: Response): Promise<unknown[]> {
  const text = await response.text();
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line): unknown => JSON.parse(line));
}

/** Reads an NDJSON body line by line, as chunks arrive. */
export function lineReader(response: Response): {
  readonly next: () => Promise<unknown>;
  /** Reads on until the service closes the stream, which it does once the Reply is stored. */
  readonly toEnd: () => Promise<void>;
} {
  const { body } = response;
  if (body === null) {
    throw new Error("The response has no body.");
  }
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buffered = "";
  const next = async (): Promise<unknown> => {
    const end = buffered.indexOf("\n");
    if (end !== -1) {
      const line = buffered.slice(0, end);
      buffered = buffered.slice(end + 1);
      return JSON.parse(line);
    }
    const { done, value } = await reader.read();
    if (done) {
      throw new Error(
        `The stream ended; left over: ${JSON.stringify(buffered)}`,
      );
    }
    buffered += value;
    return await next();
  };
  const toEnd = async (): Promise<void> => {
    const { done } = await reader.read();
    if (!done) {
      await toEnd();
    }
  };
  return { next, toEnd };
}

/** Reads lines until one equals `chunk`; returns every line read. */
export async function readUntil(
  reader: ReturnType<typeof lineReader>,
  chunk: unknown,
  read: unknown[] = [],
): Promise<unknown[]> {
  const line = await reader.next();
  read.push(line);
  return JSON.stringify(line) === JSON.stringify(chunk)
    ? read
    : await readUntil(reader, chunk, read);
}

/** A stored Message: what the database holds for it. */
export interface StoredRow {
  readonly id: string;
  readonly role: string;
  readonly parts: unknown;
  readonly outcome: unknown;
}

/** The Conversation's stored Messages, in order. */
export async function stored(
  pool: Pool,
  conversationId: string,
): Promise<StoredRow[]> {
  const { rows } = await pool.query<StoredRow>(
    `select id, role, parts, outcome from messages
     where conversation_id = $1 order by position`,
    [conversationId],
  );
  return rows;
}

/** Waits until the Reply `replyId` is no longer `replying`, and returns its row. */
export async function settled(pool: Pool, replyId: string): Promise<StoredRow> {
  return await vi.waitFor(
    async () => {
      const { rows } = await pool.query<StoredRow>(
        "select id, role, parts, outcome from messages where id = $1",
        [replyId],
      );
      const [row] = rows;
      if (row === undefined || isReplying(row.outcome)) {
        throw new Error(`The Reply ${replyId} is not stored as ended yet.`);
      }
      return row;
    },
    { timeout: 5000, interval: 20 },
  );
}

/** One Model call's events, given what it read and its index (0 for the first call). */
export type ModelScript = (
  input: ModelInput,
  call: number,
  signal: AbortSignal,
) => AsyncIterable<ModelEvent> | Iterable<ModelEvent>;

/** A Model that plays `script` and records what each call read. */
export function recordingModel(script: ModelScript): {
  readonly model: Model;
  readonly inputs: ModelInput[];
} {
  const inputs: ModelInput[] = [];
  return {
    inputs,
    model: {
      describe: "a recording fake",
      async *complete(input, signal) {
        inputs.push(input);
        yield* script(input, inputs.length - 1, signal);
      },
    },
  };
}

/** Says `text` and is done. */
export function says(text: string): ModelEvent[] {
  return [{ type: "text", text }, { type: "done" }];
}

/** Calls `name` with `args` (JSON text) and is done. */
export function calls(name: string, args: string): ModelEvent[] {
  return [
    { type: "toolCall", id: newId("call"), name, arguments: args },
    { type: "done" },
  ];
}

/** Resolves once `signal` aborts. */
export function aborted(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        resolve();
      },
      { once: true },
    );
  });
}

/** A promise and the function that resolves it. */
export function gate(): {
  readonly opened: Promise<void>;
  readonly open: () => void;
} {
  let open = (): void => {
    // Replaced below.
  };
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open };
}
