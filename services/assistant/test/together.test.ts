// The service on the Together AI Model, at its HTTP seam on a fresh database,
// with a stand-in `fetch` that answers like Together's chat completions
// stream. No network. Only the requests Together would receive are asserted
// on the stand-in; everything else is what the client reads back.
import { describe, expect, it } from "vitest";
import { createTogetherModel } from "../src/model/togetherModel";
import { freshDatabase } from "./database";
import {
  assistantOn,
  chunksOf,
  envelope,
  lineReader,
  postReply,
  quiet,
  readUntil,
  settled,
  stored,
} from "./support";
import {
  answers,
  assistantCalled,
  callContinues,
  callStarts,
  chunk,
  modelId,
  reasonsAs,
  streams,
  streamsThenWaits,
  together,
  toolResult,
  unreachable,
} from "./togetherStandIn";

const apiKey = "tgp_v1_made-up-key-for-the-tests-0123456789";
const baseUrl = "https://together.test/v1";

const unauthorized = 401;
const tooManyRequests = 429;
const serverError = 500;

function modelOn(standIn: ReturnType<typeof together>) {
  return createTogetherModel({
    apiKey,
    baseUrl,
    model: modelId,
    log: quiet,
    fetch: standIn.fetch,
  });
}

describe("the service on Together AI", () => {
  it("sends Together the key, the model, a streamed request and the open_search tool", async () => {
    const pool = await freshDatabase();
    const standIn = together(streams(chunk({ content: "Hi" })));

    const response = await postReply(
      assistantOn(pool, modelOn(standIn)),
      envelope("hello there"),
    );
    await response.text();

    expect(standIn.received).toHaveLength(1);
    const [request] = standIn.received;
    expect(request).toMatchObject({
      url: `${baseUrl}/chat/completions`,
      method: "POST",
      authorization: `Bearer ${apiKey}`,
    });
    expect(request?.body).toMatchObject({
      model: modelId,
      stream: true,
      tools: [
        {
          type: "function",
          function: {
            name: "open_search",
            description: expect.stringContaining("Open Search for the User"),
            parameters: {
              type: "object",
              properties: { query: { type: "string" } },
              required: ["query"],
            },
          },
        },
      ],
    });
    expect(request?.body.messages).toMatchObject([
      { role: "system" },
      { role: "user", content: "hello there" },
    ]);
  });

  it("streams `reasoning` as a Thinking Part and `content` as text, and ignores any other delta field", async () => {
    const pool = await freshDatabase();
    const standIn = together(
      streams(
        chunk({ role: "assistant", reasoning: "The User says hello." }),
        chunk({ reasoning: " I should greet them." }),
        chunk({ content: "Hello" }),
        chunk({ content: ", Alice.", mood: "cheerful" }),
        chunk({}),
      ),
    );
    const request = envelope("hello");

    const response = await postReply(
      assistantOn(pool, modelOn(standIn)),
      request,
    );

    expect(await chunksOf(response)).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "thinking" },
      { type: "textDelta", text: "The User says hello." },
      { type: "textDelta", text: " I should greet them." },
      { type: "partFinished" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Hello" },
      { type: "textDelta", text: ", Alice." },
      { type: "partFinished" },
      { type: "finished" },
    ]);
    expect(
      (await stored(pool, request.conversationId))[1]?.parts,
    ).toStrictEqual([
      {
        kind: "thinking",
        text: "The User says hello. I should greet them.",
      },
      { kind: "text", text: "Hello, Alice." },
    ]);
  });

  it("reads reasoning sent as `reasoning_content`, and a chunk's reasoning before its text", async () => {
    const pool = await freshDatabase();
    const standIn = together(
      streams(reasonsAs("Greet them.", "Hello"), reasonsAs(null, "!")),
    );

    const response = await postReply(
      assistantOn(pool, modelOn(standIn)),
      envelope("hello"),
    );

    expect(await chunksOf(response)).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "thinking" },
      { type: "textDelta", text: "Greet them." },
      { type: "partFinished" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Hello" },
      { type: "textDelta", text: "!" },
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("joins a tool call's fragments into one `open_search` call, and tells Together Search is open", async () => {
    const pool = await freshDatabase();
    const standIn = together(
      streams(
        chunk({ role: "assistant", content: "Let me look." }),
        callStarts(0, "call_1", "open_search"),
        callContinues(0, '{"qu'),
        callContinues(0, 'ery":"grace'),
        callContinues(0, '"}'),
      ),
      streams(chunk({ content: "Search is open." })),
    );

    const response = await postReply(
      assistantOn(pool, modelOn(standIn)),
      envelope("find grace"),
    );

    expect(await chunksOf(response)).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Let me look." },
      { type: "partFinished" },
      { type: "featureCall", name: "search:start", args: { query: "grace" } },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Search is open." },
      { type: "partFinished" },
      { type: "finished" },
    ]);
    expect(standIn.received).toHaveLength(2);
    expect(standIn.received[1]?.body.messages).toMatchObject([
      { role: "system" },
      { role: "user", content: "find grace" },
      assistantCalled("Let me look.", {
        id: "call_1",
        name: "open_search",
        args: '{"query":"grace"}',
      }),
      toolResult("call_1", "Search is open for the User with that query."),
    ]);
  });

  it.each([
    ["401", answers(unauthorized, apiKey), "Together AI refused the API key."],
    [
      "429",
      answers(tooManyRequests, apiKey),
      "Together AI is rate-limiting this key.",
    ],
    ["500", answers(serverError, apiKey), "Together AI answered 500."],
    ["a network error", unreachable, "Together AI could not be reached."],
  ])(
    "fails the Reply on %s after one request, and never shows the key",
    async (_case, answer, detail) => {
      const pool = await freshDatabase();
      const standIn = together(answer);
      const request = envelope("hello");

      const response = await postReply(
        assistantOn(pool, modelOn(standIn)),
        request,
      );
      const body = await response.text();

      expect(standIn.received).toHaveLength(1);
      expect(
        body
          .trim()
          .split("\n")
          .map((line): unknown => JSON.parse(line)),
      ).toStrictEqual([
        { type: "started" },
        { type: "failed", error: { kind: "unavailable", detail } },
      ]);
      expect(body).not.toContain(apiKey);
      const rows = await stored(pool, request.conversationId);
      expect(rows.at(-1)?.outcome).toMatchObject({ state: "failed" });
      expect(JSON.stringify(rows)).not.toContain(apiKey);
    },
  );

  it("stores the Reply `stopped`, with what came, when the client aborts mid-stream", async () => {
    const pool = await freshDatabase();
    const standIn = together(streamsThenWaits(chunk({ content: "Once upon" })));
    const request = envelope("tell me a story");
    const stop = new AbortController();

    const response = await postReply(
      assistantOn(pool, modelOn(standIn)),
      request,
      stop.signal,
    );
    await readUntil(lineReader(response), {
      type: "textDelta",
      text: "Once upon",
    });
    stop.abort();

    const row = await settled(pool, request.replyId);
    expect(row.outcome).toStrictEqual({ state: "stopped" });
    expect(row.parts).toStrictEqual([{ kind: "text", text: "Once upon" }]);
  });
});
