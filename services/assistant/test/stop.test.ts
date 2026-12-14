// A Stopped Reply: stored as the User saw it, in the right order, however
// the abort and the next Reply request interleave.
import { describe, expect, it } from "vitest";
import { freshDatabase } from "./database";
import {
  aborted,
  assistantMessage,
  assistantOn,
  chunksOf,
  envelope,
  gate,
  lineReader,
  postReply,
  readUntil,
  recordingModel,
  says,
  settled,
  stored,
} from "./support";

const ok = 200;
const conflict = 409;

describe("a Reply aborted mid-stream", () => {
  it("is stored `stopped`, with what it had produced", async () => {
    const pool = await freshDatabase();
    const { model } = recordingModel(async function* (_input, _call, signal) {
      yield { type: "text", text: "Hello " };
      await aborted(signal);
      yield { type: "text", text: "never sent" };
      yield { type: "done" };
    });
    const request = envelope("hello");
    const stop = new AbortController();
    const response = await postReply(
      assistantOn(pool, model),
      request,
      stop.signal,
    );
    const reader = lineReader(response);
    await readUntil(reader, { type: "textDelta", text: "Hello " });

    stop.abort();

    expect(await settled(pool, request.replyId)).toMatchObject({
      parts: [{ kind: "text", text: "Hello " }],
      outcome: { state: "stopped" },
    });
  });

  it("whose next request carries it with shorter text is stored as that, and the next Model call reads it", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(
      async function* (_input, call, signal) {
        if (call === 0) {
          yield { type: "text", text: "Grace is " };
          yield { type: "text", text: "a gift" };
          await aborted(signal);
          return;
        }
        yield* says("Yes.");
      },
    );
    const app = assistantOn(pool, model);
    const first = envelope("What is grace?");
    const stop = new AbortController();
    const reader = lineReader(await postReply(app, first, stop.signal));
    await readUntil(reader, { type: "textDelta", text: "a gift" });
    stop.abort();
    await settled(pool, first.replyId);
    // The browser showed only the first delta when the User pressed Stop.
    const asSeen = assistantMessage(
      first.replyId,
      [{ kind: "text", text: "Grace is " }],
      { state: "stopped" },
    );

    await chunksOf(
      await postReply(
        app,
        envelope("Go on", {
          conversationId: first.conversationId,
          previous: asSeen,
        }),
      ),
    );

    expect((await stored(pool, first.conversationId))[1]).toMatchObject({
      parts: [{ kind: "text", text: "Grace is " }],
      outcome: { state: "stopped" },
    });
    expect(inputs[1]?.messages[1]).toStrictEqual({
      role: "assistant",
      text: "Grace is ",
      toolCalls: [],
    });
  });

  it("keeps the browser's copy when the next request arrives before the aborted Reply is stored", async () => {
    const pool = await freshDatabase();
    // The first call ignores the abort until the gate opens, so the aborted
    // Reply is still `replying` when the next request is taken.
    const late = gate();
    const { model, inputs } = recordingModel(async function* (_input, call) {
      if (call === 0) {
        yield { type: "text", text: "Hello there, friend" };
        await late.opened;
        yield { type: "text", text: " and more" };
        yield { type: "done" };
        return;
      }
      yield* says("Second.");
    });
    const app = assistantOn(pool, model);
    const first = envelope("hi");
    const stop = new AbortController();
    const reader = lineReader(await postReply(app, first, stop.signal));
    await readUntil(reader, { type: "textDelta", text: "Hello there, friend" });
    stop.abort();
    const second = envelope("again", {
      conversationId: first.conversationId,
      previous: assistantMessage(
        first.replyId,
        [{ kind: "text", text: "Hello" }],
        { state: "stopped" },
      ),
    });

    const secondChunks = await chunksOf(await postReply(app, second));
    late.open();
    await reader.toEnd();

    expect(secondChunks.at(-1)).toStrictEqual({ type: "finished" });
    expect(inputs[1]?.messages).toStrictEqual([
      { role: "user", text: "hi" },
      { role: "assistant", text: "Hello", toolCalls: [] },
      { role: "user", text: "again" },
    ]);
    // The aborted Reply's stream ends once its late write is done; it lost.
    expect(await stored(pool, first.conversationId)).toStrictEqual([
      {
        id: first.message.id,
        role: "user",
        parts: [{ kind: "text", text: "hi" }],
        outcome: null,
      },
      {
        id: first.replyId,
        role: "assistant",
        parts: [{ kind: "text", text: "Hello" }],
        outcome: { state: "stopped" },
      },
      {
        id: second.message.id,
        role: "user",
        parts: [{ kind: "text", text: "again" }],
        outcome: null,
      },
      {
        id: second.replyId,
        role: "assistant",
        parts: [{ kind: "text", text: "Second." }],
        outcome: { state: "finished" },
      },
    ]);
  });
});

describe("a Reply Stopped while Waiting", () => {
  it("whose request arrives after the next one gets 409 and stores nothing", async () => {
    const pool = await freshDatabase();
    const app = assistantOn(pool);
    const first = envelope("lost");
    // The User stopped the first Reply before anything came back, and sent
    // again; the second request is taken first.
    const second = envelope("again", {
      conversationId: first.conversationId,
      previous: assistantMessage(first.replyId, [], { state: "stopped" }),
    });
    await chunksOf(await postReply(app, second));

    const late = await postReply(app, first);

    expect(late.status).toBe(conflict);
    expect(await late.json()).toStrictEqual({
      error: "This Message was already sent.",
    });
    expect(
      (await stored(pool, first.conversationId)).map((row) => row.id),
    ).toStrictEqual([second.message.id, second.replyId]);
  });

  it("is retired once, even when it comes again as the `previous` of a new Message", async () => {
    const pool = await freshDatabase();
    const app = assistantOn(pool);
    const first = envelope("lost");
    const previous = assistantMessage(first.replyId, [], { state: "stopped" });
    await chunksOf(
      await postReply(
        app,
        envelope("again", { conversationId: first.conversationId, previous }),
      ),
    );

    const another = await postReply(
      app,
      envelope("and again", { conversationId: first.conversationId, previous }),
    );

    expect(another.status).toBe(ok);
    await chunksOf(another);
    expect((await postReply(app, first)).status).toBe(conflict);
  });
});

describe("a request that has already aborted", () => {
  it("stores nothing", async () => {
    const pool = await freshDatabase();
    const request = envelope("too late");
    const stop = new AbortController();
    stop.abort();

    const response = await postReply(assistantOn(pool), request, stop.signal);
    await response.text();

    expect(await stored(pool, request.conversationId)).toStrictEqual([]);
    const { rows } = await pool.query("select id from conversations");
    expect(rows).toStrictEqual([]);
  });
});
