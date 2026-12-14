// The `open_search` tool with a query alone: a valid call becomes a
// `search:start` Feature Call and the Model reads that Search is open; a bad
// call is refused; a Reply makes at most 8 Model calls. Its Collections and
// Filters are in `open-search.test.ts`.
import { describe, expect, it } from "vitest";
import type { ModelEvent } from "../src/model/model";
import { freshDatabase } from "./database";
import {
  assistantOn,
  calls,
  chunksOf,
  envelope,
  postReply,
  recordingModel,
  says,
  stored,
} from "./support";

const maxModelCalls = 8;
const searchOpened = "Search is open for the User with that query.";

function featureCalls(chunks: readonly unknown[]): unknown[] {
  return chunks.filter(
    (chunk) =>
      typeof chunk === "object" &&
      chunk !== null &&
      "type" in chunk &&
      chunk.type === "featureCall",
  );
}

describe("the open_search tool", () => {
  it("becomes a `search:start` Feature Call, and the next Model call reads the tool result", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel((_input, call): ModelEvent[] =>
      call === 0
        ? [
            { type: "text", text: "Let me look." },
            {
              type: "toolCall",
              id: "call-1",
              name: "open_search",
              arguments: '{"query":"grace"}',
            },
            { type: "done" },
          ]
        : says("Search is open."),
    );
    const request = envelope("Find grace");

    const chunks = await chunksOf(
      await postReply(assistantOn(pool, model), request),
    );

    expect(chunks).toStrictEqual([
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
    expect(inputs[1]?.messages.slice(1)).toStrictEqual([
      {
        role: "assistant",
        text: "Let me look.",
        toolCalls: [
          {
            id: "call-1",
            name: "open_search",
            arguments: '{"query":"grace"}',
          },
        ],
      },
      { role: "tool", toolCallId: "call-1", text: searchOpened },
    ]);
    expect((await stored(pool, request.conversationId))[1]).toMatchObject({
      parts: [
        { kind: "text", text: "Let me look." },
        { kind: "featureCall", name: "search:start", args: { query: "grace" } },
        { kind: "text", text: "Search is open." },
      ],
      outcome: { state: "finished" },
    });
  });

  it.each([
    [
      "no query",
      "{}",
      "That call was refused: `open_search` needs a non-empty `query`.",
    ],
    [
      "an empty query",
      '{"query":"  "}',
      "That call was refused: `open_search` needs a non-empty `query`.",
    ],
    [
      "arguments that are a list",
      '["grace"]',
      "That call was refused: `open_search` needs a non-empty `query`.",
    ],
    [
      "arguments that are not JSON",
      "{query",
      "That call was refused: its arguments are not JSON.",
    ],
  ])(
    "with %s emits no Feature Call, and the Model reads the refusal",
    async (_case, args, refusal) => {
      const pool = await freshDatabase();
      const { model, inputs } = recordingModel((_input, call) =>
        call === 0 ? calls("open_search", args) : says("Sorry."),
      );

      const chunks = await chunksOf(
        await postReply(assistantOn(pool, model), envelope("Find")),
      );

      expect(featureCalls(chunks)).toStrictEqual([]);
      expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
      expect(inputs[1]?.messages.at(-1)).toMatchObject({
        role: "tool",
        text: refusal,
      });
    },
  );

  it.each(["delete", "search"])(
    "refuses a call to a tool it does not have: %s",
    async (name) => {
      const pool = await freshDatabase();
      const { model, inputs } = recordingModel((_input, call) =>
        call === 0 ? calls(name, '{"query":"grace"}') : says("Sorry."),
      );

      const chunks = await chunksOf(
        await postReply(assistantOn(pool, model), envelope("Find")),
      );

      expect(featureCalls(chunks)).toStrictEqual([]);
      expect(inputs[1]?.messages.at(-1)).toMatchObject({
        role: "tool",
        text: `That call was refused: there is no tool named "${name}".`,
      });
    },
  );

  it("a Model that keeps calling tools stops after 8 calls, still sends the 8th call's Feature Call, and ends `finished`", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel((_input, call) =>
      calls("open_search", JSON.stringify({ query: `q${call + 1}` })),
    );

    const chunks = await chunksOf(
      await postReply(assistantOn(pool, model), envelope("Find everything")),
    );

    expect(inputs).toHaveLength(maxModelCalls);
    expect(featureCalls(chunks)).toStrictEqual(
      ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8"].map((query) => ({
        type: "featureCall",
        name: "search:start",
        args: { query },
      })),
    );
    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });
});
