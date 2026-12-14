// Requests to one Conversation at the same moment: the Conversation's row
// lock serialises them, and none ends in a 500.
import { describe, expect, it, vi } from "vitest";
import { freshDatabase } from "./database";
import { assistantOn, chunksOf, envelope, postReply, stored } from "./support";

const ok = 200;
const conflict = 409;

describe("a request that aborts while it waits for the Conversation", () => {
  it("stores nothing once it gets the lock", async () => {
    const pool = await freshDatabase();
    const app = assistantOn(pool);
    const first = envelope("first");
    await chunksOf(await postReply(app, first));
    // Another transaction holds the Conversation, as a request still being
    // taken would.
    const holder = await pool.connect();
    await holder.query("begin");
    await holder.query("select 1 from conversations where id = $1 for update", [
      first.conversationId,
    ]);
    const late = envelope("too late", { conversationId: first.conversationId });
    const stop = new AbortController();
    const response = postReply(app, late, stop.signal);
    await vi.waitFor(
      async () => {
        const { rows } = await pool.query<{ waiting: number }>(
          `select count(*)::int as waiting from pg_stat_activity
           where datname = current_database() and wait_event_type = 'Lock'`,
        );
        if (rows[0]?.waiting !== 1) {
          throw new Error("The request is not waiting for the lock yet.");
        }
      },
      { timeout: 5000, interval: 20 },
    );

    stop.abort();
    await holder.query("commit");
    holder.release();
    await (await response).text();

    expect(
      (await stored(pool, first.conversationId)).map((row) => row.id),
    ).toStrictEqual([first.message.id, first.replyId]);
  });
});

describe("two requests to one new Conversation at once", () => {
  it("never end in a 500: both are stored, one after the other", async () => {
    const pool = await freshDatabase();
    const app = assistantOn(pool);
    const a = envelope("first");
    const b = envelope("second", { conversationId: a.conversationId });

    const responses = await Promise.all([postReply(app, a), postReply(app, b)]);

    expect(responses.map((response) => response.status)).toStrictEqual([
      ok,
      ok,
    ]);
    await Promise.all(responses.map(chunksOf));
    const rows = await stored(pool, a.conversationId);
    expect(rows.map((row) => row.role)).toStrictEqual([
      "user",
      "assistant",
      "user",
      "assistant",
    ]);
    expect(new Set(rows.map((row) => row.id))).toStrictEqual(
      new Set([a.message.id, a.replyId, b.message.id, b.replyId]),
    );
  });

  it("to a Conversation that exists are both stored, one after the other", async () => {
    const pool = await freshDatabase();
    const app = assistantOn(pool);
    const first = envelope("first");
    await chunksOf(await postReply(app, first));
    const requests = ["a", "b", "c", "d"].map((text) =>
      envelope(text, { conversationId: first.conversationId }),
    );

    const responses = await Promise.all(
      requests.map((request) => postReply(app, request)),
    );

    expect(responses.map((response) => response.status)).toStrictEqual(
      requests.map(() => ok),
    );
    await Promise.all(responses.map(chunksOf));
    expect(
      (await stored(pool, first.conversationId)).map((row) => row.role),
    ).toStrictEqual(
      Array.from({ length: requests.length + 1 }).flatMap(() => [
        "user",
        "assistant",
      ]),
    );
  });

  it("never end in a 500 when they carry the same Message: one is stored, the other gets 409", async () => {
    const pool = await freshDatabase();
    const app = assistantOn(pool);
    const a = envelope("same");
    const b = { ...a, replyId: `${a.replyId}-b` };

    const responses = await Promise.all([postReply(app, a), postReply(app, b)]);

    expect(
      responses
        .map((response) => response.status)
        .toSorted((left, right) => left - right),
    ).toStrictEqual([ok, conflict]);
    await Promise.all(responses.map((response) => response.text()));
    expect(await stored(pool, a.conversationId)).toHaveLength(2);
  });
});
