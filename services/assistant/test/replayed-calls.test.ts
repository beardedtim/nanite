// What a later Reply's Model call reads of an earlier Reply's Feature Calls:
// the tool call that made each, and its result, so the Model never reads one
// as text it could write in place of calling the tool.
import { describe, expect, it } from "vitest";
import { freshDatabase } from "./database";
import { collections } from "./openSearch";
import {
  assistantMessage,
  assistantOn,
  chunksOf,
  envelope,
  postReply,
  recordingModel,
  says,
} from "./support";

describe("a past Feature Call", () => {
  it("a Feature Call Part is read back as the tool call that made it, and its result, between the Assistant's text", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Here."));
    const app = assistantOn(pool, model);
    const first = envelope("hi", { collections });
    const previous = assistantMessage(
      first.replyId,
      [
        { kind: "text", text: "Opening Search." },
        { kind: "featureCall", name: "search:start", args: { query: "grace" } },
        {
          kind: "featureCall",
          name: "search:start",
          args: {
            query: "mercy",
            collections: [
              {
                collectionId: "writings",
                filters: {
                  author: { kind: "choice", value: "augustine" },
                  year: { kind: "range", from: 380, to: null },
                  work: { kind: "text", value: "Confessions" },
                },
              },
            ],
          },
        },
        { kind: "text", text: "Both are open." },
      ],
      { state: "finished" },
    );
    await chunksOf(await postReply(app, first));

    await chunksOf(
      await postReply(
        app,
        envelope("thanks", {
          conversationId: first.conversationId,
          previous,
          collections,
        }),
      ),
    );

    expect(inputs[1]?.messages.slice(1, -1)).toStrictEqual([
      {
        role: "assistant",
        text: "Opening Search.",
        toolCalls: [
          {
            id: `${first.replyId}-1`,
            name: "open_search",
            arguments: '{"query":"grace"}',
          },
          {
            id: `${first.replyId}-2`,
            name: "open_search",
            arguments:
              '{"query":"mercy","collections":[{"collection":"writings","filters":{"author":"augustine","year":{"from":380},"work":"Confessions"}}]}',
          },
        ],
      },
      {
        role: "tool",
        toolCallId: `${first.replyId}-1`,
        text: "Search is open for the User with that query.",
      },
      {
        role: "tool",
        toolCallId: `${first.replyId}-2`,
        text: "Search is open for the User with that query.",
      },
      { role: "assistant", text: "Both are open.", toolCalls: [] },
    ]);
  });

  it("a Feature Call Part no tool of the Reply made is read back as a line of text", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Here."));
    const app = assistantOn(pool, model);
    const first = envelope("hi");
    const previous = assistantMessage(
      first.replyId,
      [
        { kind: "text", text: "Opening Notes." },
        { kind: "featureCall", name: "notes:open", args: { id: "n-1" } },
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
      text: 'Opening Notes.\n\n(Opened notes:open with {"id":"n-1"})',
      toolCalls: [],
    });
  });
});
