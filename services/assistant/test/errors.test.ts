// The Reply requests the service refuses, at its HTTP seam on a fresh
// database: each status in the error table, and that none stores anything.
import { describe, expect, it } from "vitest";
import { freshDatabase } from "./database";
import {
  assistantOn,
  chunksOf,
  envelope,
  newId,
  postReply,
  stored,
  userMessage,
} from "./support";

const ok = 200;
const badRequest = 400;
const notFound = 404;
const conflict = 409;
const unsupportedMediaType = 415;

const notJson = { error: "Send the Reply request as JSON." };

describe("a Reply request the service refuses", () => {
  it("is 415 when it is not sent as JSON", async () => {
    const pool = await freshDatabase();
    const app = assistantOn(pool);

    const asText = await app.request("/v0/replies", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify(envelope("hello")),
    });
    const withoutType = await app.request("/v0/replies", {
      method: "POST",
      body: new Blob([JSON.stringify(envelope("hello"))]),
    });

    expect([asText.status, withoutType.status]).toStrictEqual([
      unsupportedMediaType,
      unsupportedMediaType,
    ]);
    expect(
      await Promise.all([asText.json(), withoutType.json()]),
    ).toStrictEqual([notJson, notJson]);
  });

  it("accepts JSON with parameters, in any case", async () => {
    const pool = await freshDatabase();

    const response = await assistantOn(pool).request("/v0/replies", {
      method: "POST",
      headers: { "content-type": "Application/JSON; charset=utf-8" },
      body: JSON.stringify(envelope("hello")),
    });

    expect(response.status).toBe(ok);
    await response.body?.cancel();
  });

  it.each([
    ["a body that is not JSON", "{"],
    ["no userId", JSON.stringify({ ...envelope("hi"), userId: undefined })],
    ["an empty replyId", JSON.stringify({ ...envelope("hi"), replyId: "" })],
    [
      "a replyId that is the Message's own ID",
      JSON.stringify(
        envelope("hi", { replyId: "same", message: userMessage("hi", "same") }),
      ),
    ],
    [
      "a Message that is not the User's",
      JSON.stringify({
        ...envelope("hi"),
        message: { ...userMessage("hi"), role: "assistant" },
      }),
    ],
    [
      "a previous Assistant Message with no outcome",
      JSON.stringify({
        ...envelope("hi"),
        previous: { ...userMessage("hi"), role: "assistant" },
      }),
    ],
  ])("is 400 for %s, and stores nothing", async (_case, body) => {
    const pool = await freshDatabase();

    const response = await assistantOn(pool).request("/v0/replies", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual({
      error: "This is not a valid Reply request.",
    });
    const { rows } = await pool.query("select id from conversations");
    expect(rows).toStrictEqual([]);
  });

  it("is 404 when the Conversation is another User's, and stores nothing", async () => {
    const pool = await freshDatabase();
    const app = assistantOn(pool);
    const alices = envelope("mine");
    await chunksOf(await postReply(app, alices));
    const bobs = envelope("let me in", {
      userId: "bob",
      conversationId: alices.conversationId,
    });

    const response = await postReply(app, bobs);

    expect(response.status).toBe(notFound);
    expect(await response.json()).toStrictEqual({
      error: "No such Conversation.",
    });
    expect(
      (await stored(pool, alices.conversationId)).map((row) => row.id),
    ).toStrictEqual([alices.message.id, alices.replyId]);
  });

  it("is 409 when the Message was already sent, and stores nothing", async () => {
    const pool = await freshDatabase();
    const app = assistantOn(pool);
    const first = envelope("once");
    await chunksOf(await postReply(app, first));

    const again = await postReply(
      app,
      envelope("once", {
        conversationId: first.conversationId,
        message: first.message,
      }),
    );

    expect(again.status).toBe(conflict);
    expect(await again.json()).toStrictEqual({
      error: "This Message was already sent.",
    });
    expect(await stored(pool, first.conversationId)).toHaveLength(2);
  });

  it("is 409 when the Reply's ID is already stored, even in another Conversation", async () => {
    const pool = await freshDatabase();
    const app = assistantOn(pool);
    const first = envelope("once");
    await chunksOf(await postReply(app, first));
    const sameReply = envelope("twice", { replyId: first.replyId });

    const response = await postReply(app, sameReply);

    expect(response.status).toBe(conflict);
    expect(await response.json()).toStrictEqual({
      error: "This Message was already sent.",
    });
    expect(await stored(pool, sameReply.conversationId)).toStrictEqual([]);
  });

  it("is 404 for a route the service does not offer", async () => {
    const pool = await freshDatabase();

    const response = await assistantOn(pool).request(`/v0/${newId("x")}`);

    expect(response.status).toBe(notFound);
    expect(await response.json()).toStrictEqual({ error: "No such route." });
  });
});
