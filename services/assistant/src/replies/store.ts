import type { Pool, PoolClient, QueryResultRow } from "pg";
import type { StoredMessage } from "../history";
import type { Envelope, Outcome, Part } from "./wire";

/** Postgres's code for a unique constraint that a row would break. */
const uniqueViolation = "23505";
/** The constraint a Message ID that is already stored breaks. */
const messageIdTaken = "messages_pkey";

const waiting: Outcome = { state: "replying", phase: "waiting" };

interface OwnerRow extends QueryResultRow {
  readonly owner: string;
}

interface MessageRow extends QueryResultRow {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly parts: Part[];
}

interface TakenRow extends QueryResultRow {
  readonly taken: boolean;
}

interface PositionRow extends QueryResultRow {
  readonly next: number;
}

/** Whether `error` says a Message with that ID is already stored. */
function isStoredMessageId(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    error.code === uniqueViolation &&
    "constraint" in error &&
    error.constraint === messageIdTaken
  );
}

/**
 * Stores `previous` as the User saw it. A Reply this Conversation holds takes
 * the browser's copy, whatever it holds now; one it does not hold was ended
 * in the browser before its own request got this far, so it is retired.
 */
async function storePrevious(
  client: PoolClient,
  { conversationId, previous }: Envelope,
): Promise<void> {
  if (previous?.role !== "assistant") {
    return;
  }
  const replaced = await client.query(
    `update messages set parts = $3, outcome = $4
     where id = $1 and conversation_id = $2 and role = 'assistant'`,
    [
      previous.id,
      conversationId,
      JSON.stringify(previous.parts),
      JSON.stringify(previous.outcome),
    ],
  );
  if (replaced.rowCount === 0) {
    await client.query(
      `insert into retired_replies (id, conversation_id) values ($1, $2)
       on conflict do nothing`,
      [previous.id, conversationId],
    );
  }
}

async function isTaken(
  client: PoolClient,
  { message, replyId }: Envelope,
): Promise<boolean> {
  const { rows } = await client.query<TakenRow>(
    `select exists (select 1 from messages where id = any($1))
         or exists (select 1 from retired_replies where id = $2) as taken`,
    [[message.id, replyId], replyId],
  );
  return rows[0]?.taken === true;
}

/** Stores the User's Message, then the Reply's row (no Parts, Waiting), at the next two positions. */
async function storeExchange(
  client: PoolClient,
  { conversationId, message, replyId }: Envelope,
): Promise<void> {
  const { rows } = await client.query<PositionRow>(
    `select coalesce(max(position) + 1, 0) as next from messages
     where conversation_id = $1`,
    [conversationId],
  );
  const next = rows[0]?.next ?? 0;
  await client.query(
    `insert into messages (id, conversation_id, position, role, parts, outcome, created_at)
     values ($1, $2, $3, 'user', $4, null, $5),
            ($6, $2, $3 + 1, 'assistant', '[]', $7, now())`,
    [
      message.id,
      conversationId,
      next,
      JSON.stringify(message.parts),
      message.createdAt,
      replyId,
      JSON.stringify(waiting),
    ],
  );
}

async function readHistory(
  client: PoolClient,
  conversationId: string,
): Promise<StoredMessage[]> {
  const { rows } = await client.query<MessageRow>(
    `select id, role, parts from messages
     where conversation_id = $1 order by position`,
    [conversationId],
  );
  return rows.map(({ id, role, parts }) => ({ id, role, parts }));
}

/** Steps 2–4 of a Reply, on a connection inside a transaction. */
async function accept(
  client: PoolClient,
  envelope: Envelope,
  signal: AbortSignal,
): Promise<Accepted> {
  const { userId, conversationId } = envelope;
  await client.query(
    `insert into conversations (id, user_id) values ($1, $2)
     on conflict do nothing`,
    [conversationId, userId],
  );
  // Held until the transaction ends, so two requests to one Conversation
  // never interleave.
  const { rows } = await client.query<OwnerRow>(
    "select user_id as owner from conversations where id = $1 for update",
    [conversationId],
  );
  if (signal.aborted) {
    return { kind: "aborted" };
  }
  if (rows[0]?.owner !== userId) {
    return { kind: "notFound" };
  }
  await storePrevious(client, envelope);
  if (await isTaken(client, envelope)) {
    return { kind: "alreadySent" };
  }
  await storeExchange(client, envelope);
  return {
    kind: "accepted",
    history: await readHistory(client, conversationId),
  };
}

/** What `acceptReply` decided. */
export type Accepted =
  | {
      readonly kind: "accepted";
      /** The Conversation's Messages in order, the new User Message and the Reply's row included. */
      readonly history: readonly StoredMessage[];
    }
  | { readonly kind: "notFound" }
  | { readonly kind: "alreadySent" }
  | { readonly kind: "aborted" };

/**
 * Takes a Reply request in one transaction that holds the Conversation's
 * lock: creates the Conversation for its User, stores `previous` as the User
 * saw it, then the User's Message and the Reply's row. Anything but
 * `accepted` stores nothing.
 */
export async function acceptReply(
  pool: Pool,
  envelope: Envelope,
  signal: AbortSignal,
): Promise<Accepted> {
  if (signal.aborted) {
    return { kind: "aborted" };
  }
  const client = await pool.connect();
  try {
    await client.query("begin");
    const accepted = await accept(client, envelope, signal);
    await client.query(accepted.kind === "accepted" ? "commit" : "rollback");
    return accepted;
  } catch (error) {
    await client.query("rollback");
    // A Message ID stored by a request to another Conversation at the same
    // moment, which this Conversation's lock does not hold back. Any other
    // broken constraint is a bug, and surfaces as one.
    if (isStoredMessageId(error)) {
      return { kind: "alreadySent" };
    }
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Stores how the Reply ended, only while its row is still `replying`: a row
 * a later request has replaced keeps the browser's copy.
 */
export async function finishReply(
  pool: Pool,
  replyId: string,
  parts: readonly Part[],
  outcome: Outcome,
): Promise<void> {
  await pool.query(
    `update messages set parts = $2, outcome = $3
     where id = $1 and outcome ->> 'state' = 'replying'`,
    [replyId, JSON.stringify(parts), JSON.stringify(outcome)],
  );
}
