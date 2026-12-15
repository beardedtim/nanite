import {
  type ApiDependencies,
  createApi,
  type Log,
  type VerifyToken,
} from "@nanite/service-api";
import {
  createAssistant,
  createFakeModel,
  type FakeModelOptions,
  sorenLibrary,
} from "@nanite/service-assistant";
import type {
  AssistantApi,
  ReplyChunk,
  ReplyRequest,
  UserMessage,
} from "@nanite/use-cases";
import type { Pool } from "pg";
import type { AccessTokenSource } from "../../shared/accessToken";
import { createHttpAssistantApi } from "../httpAssistantApi";
import { failingOnLog, offered, recording } from "./contract";
import { assistantTemplateDatabase, freshDatabase } from "./database";
import { fakeSoren } from "./searchContract";

// What `httpAssistantApi.contract.test.ts` runs the Assistant adapter on: the
// API, in-process, whose `assistant` is the Assistant service, in-process too.
// The API sends the Collections it reads from its stand-in Soren with each
// Reply request.

const alice = "alice-access-token";
const bob = "bob-access-token";

/** The tokens the API accepts here, and the Users they belong to. */
const users: Readonly<Record<string, { id: string; name: string }>> = {
  [alice]: { id: "user-1", name: "alice" },
  [bob]: { id: "user-2", name: "bob" },
};

// The API accepts only the known tokens, so a request that reaches the
// Assistant carried exactly `Authorization: Bearer <token>`.
const acceptTheKnownTokens: VerifyToken = (token) =>
  Promise.resolve(Object.hasOwn(users, token) ? users[token] : undefined);

const messageCreatedAt = "2026-12-13T10:00:00.000Z";

function userSays(id: string, text: string): UserMessage {
  return {
    id,
    role: "user",
    parts: [{ kind: "text", text }],
    createdAt: messageCreatedAt,
  };
}

let drawn = 0;

/** A token the API accepts, alice's or bob's. */
export const aliceToken = alice;
export const bobToken = bob;

export const createdAt = messageCreatedAt;

/** A `log` that does nothing: no test asserts on what a service logs. */
export function ignore(): void {
  // Nothing to record.
}

export function tokenSource(token: string | undefined): AccessTokenSource {
  return () => Promise.resolve(token);
}

/** A Reply request with fresh IDs, in a new Conversation unless `overrides` say otherwise. */
export function asking(
  text: string,
  overrides: Partial<ReplyRequest> = {},
): ReplyRequest {
  drawn += 1;
  return {
    conversationId: `c-${drawn}`,
    replyId: `m-reply-${drawn}`,
    message: userSays(`m-${drawn}`, text),
    previous: undefined,
    ...overrides,
  };
}

/** Every chunk of the Reply to `request`, read to its end. */
export async function replyTo(
  assistant: AssistantApi,
  request: ReplyRequest,
): Promise<ReplyChunk[]> {
  const chunks: ReplyChunk[] = [];
  for await (const chunk of assistant.reply(
    request,
    new AbortController().signal,
  )) {
    chunks.push(chunk);
  }
  return chunks;
}

export function failed(detail: string): ReplyChunk {
  return { type: "failed", error: { kind: "unavailable", detail } };
}

/** How the adapter names the request for `request`'s Conversation in a `detail`. */
export function sentFor(request: ReplyRequest): string {
  return `POST /v0/conversations/${encodeURIComponent(request.conversationId)}/replies`;
}

/** What the Assistant service stored as the outcome of the Message `id`. */
export async function storedOutcome(pool: Pool, id: string): Promise<unknown> {
  const { rows } = await pool.query<{ outcome: unknown }>(
    "select outcome from messages where id = $1",
    [id],
  );
  return rows[0]?.outcome;
}

/** The IDs of the Conversations the Assistant service stored. */
export async function storedConversationIds(pool: Pool): Promise<string[]> {
  const { rows } = await pool.query<{ id: string }>(
    "select id from conversations order by id",
  );
  return rows.map(({ id }) => id);
}

export interface AssistantOnTheApiOptions {
  /** The token alice's adapter sends; alice's own by default. */
  readonly token?: string | undefined;
  /** The fake Model's waits; none by default. */
  readonly model?: FakeModelOptions;
  /** Stands in for the Assistant service. */
  readonly assistant?: ApiDependencies["assistant"];
  /** The API's log; by default, any log fails the test. */
  readonly log?: Log;
  /** Collects the URL of each request the adapter sends. */
  readonly sent?: string[];
  /** Soren's MCP server, the Assistant service's library; none by default. */
  readonly sorenMcpUrl?: string;
}

/**
 * The Assistant adapter on the real API, in-process, recording its routes in
 * `used`. The API's `assistant` is the Assistant service, in-process too, with
 * the fake Model (and the library at `sorenMcpUrl`, when given), and its
 * `soren` a stand-in whose sources are `sorenAnswers.ts`'s `collections`.
 * Each service has its own fresh database.
 */
export async function assistantOnTheApi(
  used: Set<string>,
  options: AssistantOnTheApiOptions = {},
) {
  const assistantPool = await freshDatabase(assistantTemplateDatabase);
  const assistantApp = createAssistant({
    pool: assistantPool,
    model: createFakeModel(options.model ?? { startWaitMs: 0, wordWaitMs: 0 }),
    library:
      options.sorenMcpUrl === undefined
        ? undefined
        : sorenLibrary({ url: options.sorenMcpUrl, log: ignore }),
    log: ignore,
  });
  const send = recording(
    createApi({
      pool: await freshDatabase(),
      log: options.log ?? failingOnLog(),
      verifyToken: acceptTheKnownTokens,
      // Hono's `request` is a method that may answer synchronously.
      assistant:
        options.assistant ?? (async (request) => assistantApp.request(request)),
      // Its sources are the Collections the API sends the Assistant service.
      soren: fakeSoren().soren,
    }),
    offered,
    used,
  );
  const as = (token: string | undefined) =>
    createHttpAssistantApi({
      baseUrl: "http://api.test",
      accessToken: tokenSource(token),
      fetch: (input, init) => {
        options.sent?.push(new Request(input, init).url);
        return send(input, init);
      },
    });
  return {
    assistant: as("token" in options ? options.token : aliceToken),
    /** The same API and service, reached with `token`. */
    as,
    assistantPool,
  };
}
