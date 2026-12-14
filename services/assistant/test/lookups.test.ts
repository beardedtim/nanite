// Lookups after the Reply that made them: stored with it, accepted back as the
// `previous` Message, and read by the Model of a later Reply as one line each.
// And the fake Model's `look up <query>`, which makes one.
import { describe, expect, it } from "vitest";
import { createFakeModel } from "../src/model/fakeModel";
import { freshDatabase } from "./database";
import { assistantWithLibrary, fakeSoren, libraryCollections } from "./library";
import { fakeSorenPassages, nothingQuery } from "./sorenMcpCorpus";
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

/** A past Lookup's Passages the Model reads at most. */
const passagesRead = 20;
const passagesLookedUp = 25;

/** The digits of a UUID's last group. */
const uuidTail = 12;
const { confessions, verse } = fakeSorenPassages;

/** The fake Model with no waits. */
function fakeModel() {
  return createFakeModel({ startWaitMs: 0, wordWaitMs: 0 });
}

const graceLookup = {
  kind: "lookup",
  label: "Searched “grace” in the library: 217 matches",
  ok: true,
  passages: [confessions, verse],
};

describe("the fake Model's `look up <query>`", () => {
  it("searches the library and cites the first hit", async () => {
    const soren = await fakeSoren();
    const pool = await freshDatabase();
    const request = envelope("look up grace", {
      collections: libraryCollections,
    });

    const chunks = await chunksOf(
      await postReply(
        assistantWithLibrary(pool, fakeModel(), soren.url),
        request,
      ),
    );

    expect(chunks).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Looking up “grace”." },
      { type: "partFinished" },
      {
        type: "lookup",
        label: graceLookup.label,
        ok: true,
        passages: graceLookup.passages,
      },
      { type: "partStarted", kind: "text" },
      {
        type: "textDelta",
        text: `The library has this: [${confessions.where}](passage:${confessions.id}).`,
      },
      { type: "partFinished" },
      { type: "finished" },
    ]);
    expect(soren.calls).toStrictEqual([
      { name: "search_passages", arguments: { query: "grace" } },
    ]);
  });

  it("says the library has nothing when the search finds nothing", async () => {
    const soren = await fakeSoren();
    const pool = await freshDatabase();

    const chunks = await chunksOf(
      await postReply(
        assistantWithLibrary(pool, fakeModel(), soren.url),
        envelope(`look up ${nothingQuery}`),
      ),
    );

    expect(chunks).toContainEqual({
      type: "textDelta",
      text: `The library has nothing on “${nothingQuery}”.`,
    });
  });

  it("says the library cannot be reached when it has no library tools", async () => {
    const pool = await freshDatabase();

    const chunks = await chunksOf(
      await postReply(
        assistantOn(pool, fakeModel()),
        envelope("look up grace"),
      ),
    );

    expect(chunks).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      {
        type: "textDelta",
        text: "I cannot look that up: the library cannot be reached now.",
      },
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });
});

describe("a Reply's Lookups", () => {
  it("are stored with it, accepted back as `previous`, and read by the next Model call as one line", async () => {
    const soren = await fakeSoren();
    const pool = await freshDatabase();
    const first = envelope("look up grace");
    await chunksOf(
      await postReply(
        assistantWithLibrary(pool, fakeModel(), soren.url),
        first,
      ),
    );
    const [, reply] = await stored(pool, first.conversationId);
    const citation = `The library has this: [${confessions.where}](passage:${confessions.id}).`;
    const { model, inputs } = recordingModel(() => says("Here."));

    const response = await postReply(
      assistantOn(pool, model),
      envelope("thanks", {
        conversationId: first.conversationId,
        previous: assistantMessage(first.replyId, reply?.parts as unknown[], {
          state: "finished",
        }),
      }),
    );
    await chunksOf(response);

    expect(reply?.parts).toStrictEqual([
      { kind: "text", text: "Looking up “grace”." },
      graceLookup,
      { kind: "text", text: citation },
    ]);
    expect(response.status).toBe(ok);
    expect(inputs[0]?.messages[1]).toStrictEqual({
      role: "assistant",
      text: [
        "Looking up “grace”.",
        `(Looked up: Searched “grace” in the library: 217 matches. Passages: ${confessions.where} = ${confessions.id}; ${verse.where} = ${verse.id})`,
        citation,
      ].join("\n\n"),
      toolCalls: [],
    });
  });

  it("are read with at most their last 20 Passages, and a failed one with none", async () => {
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Here."));
    const app = assistantOn(pool, model);
    const first = envelope("hi");
    await chunksOf(await postReply(app, first));
    const passages = Array.from({ length: passagesLookedUp }, (_, index) => ({
      collectionId: "ccel",
      id: `00000000-0000-5000-8000-${String(index).padStart(uuidTail, "0")}`,
      where: `Place ${index}`,
    }));

    await chunksOf(
      await postReply(
        app,
        envelope("more", {
          conversationId: first.conversationId,
          previous: assistantMessage(
            first.replyId,
            [
              {
                kind: "lookup",
                label: "Searched “x” in the library: 25 matches",
                ok: true,
                passages,
              },
              {
                kind: "lookup",
                label: "Could not search the library",
                ok: false,
                passages: [],
              },
            ],
            { state: "finished" },
          ),
        }),
      ),
    );

    const listed = passages
      .slice(-passagesRead)
      .map(({ where, id }) => `${where} = ${id}`)
      .join("; ");
    expect(inputs[1]?.messages[1]).toStrictEqual({
      role: "assistant",
      text: [
        `(Looked up: Searched “x” in the library: 25 matches. Passages: ${listed})`,
        "(Looked up: Could not search the library.)",
      ].join("\n\n"),
      toolCalls: [],
    });
  });
});
