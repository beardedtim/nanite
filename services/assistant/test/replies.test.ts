// `POST /v0/replies` at the service's HTTP seam, on a fresh database per test:
// the NDJSON stream, what is stored, and the history each Model call reads.
import { describe, expect, it } from "vitest";
import { createFakeModel } from "../src/model/fakeModel";
import { freshDatabase } from "./database";
import {
  assistantMessage,
  assistantOn,
  chunksOf,
  envelope,
  postReply,
  recordingModel,
  says,
  stored,
} from "./support";

const ok = 200;

const replyFailedMessage =
  "The Assistant ran into a problem and could not finish its reply.";

describe("a Reply", () => {
  it("streams the fake's echo as NDJSON, and stores the User's Message and the Reply", async () => {
    const pool = await freshDatabase();
    const request = envelope("hello there");

    const response = await postReply(assistantOn(pool), request);

    expect(response.status).toBe(ok);
    expect(response.headers.get("content-type")).toBe("application/x-ndjson");
    expect(await chunksOf(response)).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "hello " },
      { type: "textDelta", text: "there" },
      { type: "partFinished" },
      { type: "finished" },
    ]);
    expect(await stored(pool, request.conversationId)).toStrictEqual([
      {
        id: request.message.id,
        role: "user",
        parts: [{ kind: "text", text: "hello there" }],
        outcome: null,
      },
      {
        id: request.replyId,
        role: "assistant",
        parts: [{ kind: "text", text: "hello there" }],
        outcome: { state: "finished" },
      },
    ]);
  });

  it("from the fake, `search for <query>` says so and opens Search", async () => {
    const pool = await freshDatabase();
    const request = envelope("  Search for grace ");

    const response = await postReply(assistantOn(pool), request);

    expect(await chunksOf(response)).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Searching for “grace”." },
      { type: "partFinished" },
      { type: "featureCall", name: "search:start", args: { query: "grace" } },
      { type: "finished" },
    ]);
    expect((await stored(pool, request.conversationId))[1]).toMatchObject({
      parts: [
        { kind: "text", text: "Searching for “grace”." },
        { kind: "featureCall", name: "search:start", args: { query: "grace" } },
      ],
      outcome: { state: "finished" },
    });
  });

  it("the second Reply's Model call reads the first exchange and the new Message, in order", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel((_input, call) =>
      says(call === 0 ? "Grace is a gift." : "Augustine, mostly."),
    );
    const app = assistantOn(pool, model);
    const first = envelope("What is grace?");
    await chunksOf(await postReply(app, first));
    const second = envelope("Who wrote on it?", {
      conversationId: first.conversationId,
      previous: assistantMessage(
        first.replyId,
        [{ kind: "text", text: "Grace is a gift." }],
        { state: "finished" },
      ),
    });

    await chunksOf(await postReply(app, second));

    expect(inputs[1]?.messages).toStrictEqual([
      { role: "user", text: "What is grace?" },
      { role: "assistant", text: "Grace is a gift.", toolCalls: [] },
      { role: "user", text: "Who wrote on it?" },
    ]);
    expect(inputs[1]?.systemPrompt).toContain("Church Fathers");
    expect(inputs[1]?.tools.map((tool) => tool.name)).toStrictEqual([
      "open_search",
    ]);
  });

  it("a Feature Call Part is read back as a line of text in the Assistant's Message", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Here."));
    const app = assistantOn(pool, model);
    const first = envelope("hi");
    const previous = assistantMessage(
      first.replyId,
      [
        { kind: "text", text: "Opening Search." },
        { kind: "featureCall", name: "search:start", args: { query: "grace" } },
      ],
      { state: "finished" },
    );
    await chunksOf(await postReply(app, first));

    await chunksOf(
      await postReply(
        app,
        envelope("thanks", { conversationId: first.conversationId, previous }),
      ),
    );

    expect(inputs[1]?.messages[1]).toStrictEqual({
      role: "assistant",
      text: 'Opening Search.\n\n(Opened search:start with {"query":"grace"})',
      toolCalls: [],
    });
  });

  it("streams the Model's reasoning as a Thinking Part, a new Part each time it turns to text and back", async () => {
    const pool = await freshDatabase();
    const { model } = recordingModel(() => [
      { type: "reasoning", text: "First, " },
      { type: "reasoning", text: "weigh it." },
      { type: "text", text: "Grace." },
      { type: "reasoning", text: "Then more." },
      { type: "text", text: "Peace." },
      { type: "done" },
    ]);
    const request = envelope("hello");

    const response = await postReply(assistantOn(pool, model), request);

    expect(await chunksOf(response)).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "thinking" },
      { type: "textDelta", text: "First, " },
      { type: "textDelta", text: "weigh it." },
      { type: "partFinished" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Grace." },
      { type: "partFinished" },
      { type: "partStarted", kind: "thinking" },
      { type: "textDelta", text: "Then more." },
      { type: "partFinished" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Peace." },
      { type: "partFinished" },
      { type: "finished" },
    ]);
    expect(
      (await stored(pool, request.conversationId))[1]?.parts,
    ).toStrictEqual([
      { kind: "thinking", text: "First, weigh it." },
      { kind: "text", text: "Grace." },
      { kind: "thinking", text: "Then more." },
      { kind: "text", text: "Peace." },
    ]);
  });

  it("takes a previous Message holding Thinking, and the Model never reads the Thinking", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Here."));
    const app = assistantOn(pool, model);
    const first = envelope("hi");
    const previous = assistantMessage(
      first.replyId,
      [
        { kind: "thinking", text: "A private thought." },
        { kind: "text", text: "Hello." },
      ],
      { state: "finished" },
    );
    await chunksOf(await postReply(app, first));

    const response = await postReply(
      app,
      envelope("thanks", { conversationId: first.conversationId, previous }),
    );
    await chunksOf(response);

    expect(response.status).toBe(ok);
    expect(inputs[1]?.messages[1]).toStrictEqual({
      role: "assistant",
      text: "Hello.",
      toolCalls: [],
    });
    expect((await stored(pool, first.conversationId))[1]?.parts).toStrictEqual([
      { kind: "thinking", text: "A private thought." },
      { kind: "text", text: "Hello." },
    ]);
  });

  it("a Model that fails ends the stream `failed` and the Reply is stored `failed`", async () => {
    const pool = await freshDatabase();
    const { model } = recordingModel(() => [
      { type: "text", text: "Half" },
      { type: "failed", detail: "The model could not be reached." },
    ]);
    const request = envelope("hello");

    const response = await postReply(assistantOn(pool, model), request);

    expect(await chunksOf(response)).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Half" },
      {
        type: "failed",
        error: {
          kind: "unavailable",
          detail: "The model could not be reached.",
        },
      },
    ]);
    expect((await stored(pool, request.conversationId))[1]).toMatchObject({
      parts: [{ kind: "text", text: "Half" }],
      outcome: { state: "failed", error: replyFailedMessage },
    });
  });

  it("a Model that throws ends the stream `failed`, with a detail that holds nothing of the error", async () => {
    const pool = await freshDatabase();
    const { model } = recordingModel(() => {
      throw new Error("secret-key-1234 was refused");
    });
    const request = envelope("hello");

    const response = await postReply(assistantOn(pool, model), request);

    expect(await chunksOf(response)).toStrictEqual([
      { type: "started" },
      {
        type: "failed",
        error: {
          kind: "unavailable",
          detail: "The model could not be reached.",
        },
      },
    ]);
    expect((await stored(pool, request.conversationId))[1]).toMatchObject({
      parts: [],
      outcome: { state: "failed", error: replyFailedMessage },
    });
  });
});

describe("the fake Model", () => {
  it("for `think about <topic>`, thinks first, then says it did", async () => {
    const pool = await freshDatabase();
    const request = envelope("Think about grace");

    await chunksOf(await postReply(assistantOn(pool), request));

    expect((await stored(pool, request.conversationId))[1]).toMatchObject({
      parts: [
        {
          kind: "thinking",
          text: "The User asked me to think about “grace”, so I will say that I did.",
        },
        { kind: "text", text: "I thought about “grace”." },
      ],
      outcome: { state: "finished" },
    });
  });

  it("waits before it starts, and between words", async () => {
    const pool = await freshDatabase();
    const startWaitMs = 60;
    const wordWaitMs = 30;
    // Three words, so two pauses; a timer may fire a millisecond early.
    const pausesBetweenWords = 2;
    const timerSlackMs = 5;
    const app = assistantOn(pool, createFakeModel({ startWaitMs, wordWaitMs }));
    const startedAt = performance.now();

    await chunksOf(await postReply(app, envelope("one two three")));

    expect(performance.now() - startedAt).toBeGreaterThanOrEqual(
      startWaitMs + pausesBetweenWords * wordWaitMs - timerSlackMs,
    );
  });
});
