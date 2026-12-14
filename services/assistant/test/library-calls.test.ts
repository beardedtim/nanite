// A library call that Soren does not finish: it times out, the Reply is
// stopped while it waits, or Soren goes away between the read of its tools and
// the call. None fails the Reply. And a Model that keeps calling the library
// is cut off after 8 calls, with one Lookup per call.
import { describe, expect, it, vi } from "vitest";
import type { ModelEvent, ModelInput } from "../src/model/model";
import { freshDatabase } from "./database";
import {
  assistantWithLibrary,
  fakeSoren,
  libraryCollections,
  lookups,
  toolResult,
} from "./library";
import {
  calls,
  chunksOf,
  envelope,
  postReply,
  recordingModel,
  says,
  settled,
} from "./support";

const failedLookup = {
  type: "lookup",
  label: "Could not search the library",
  ok: false,
  passages: [],
};

const maxModelCalls = 8;

/** `open_search` and Soren's four tools. */
const everyTool = 5;

/** Well inside the 10-second time limit. */
const promptlyMs = 5000;

/** Calls `search_passages` for “grace” first, then says "Done.". */
function searchThenDone(_input: ModelInput, call: number): ModelEvent[] {
  return call === 0
    ? calls("search_passages", JSON.stringify({ query: "grace" }))
    : says("Done.");
}

describe("a library call Soren does not finish", () => {
  it("fails after the time limit, the Model reads that, and the Reply finishes", async () => {
    // Holds the call until the client gives up on it.
    const soren = await fakeSoren({
      answer: (_call) => new Promise(() => undefined),
    });
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(searchThenDone);

    const chunks = await chunksOf(
      await postReply(
        assistantWithLibrary(pool, model, soren.url, { timeLimitMs: 500 }),
        envelope("Look"),
      ),
    );

    expect(toolResult(inputs[1])).toBe(
      "That call failed: the library did not answer in time.",
    );
    expect(lookups(chunks)).toStrictEqual([failedLookup]);
    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });

  it("ends `stopped` when the Reply is stopped while it waits, without waiting for Soren", async () => {
    const soren = await fakeSoren({
      answer: (_call) => new Promise(() => undefined),
    });
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(searchThenDone);
    const request = envelope("Look");
    const stop = new AbortController();
    const response = await postReply(
      assistantWithLibrary(pool, model, soren.url),
      request,
      stop.signal,
    );
    await vi.waitFor(() => {
      expect(soren.calls).toHaveLength(1);
    });
    const stoppedAt = Date.now();

    stop.abort();
    await response.body?.cancel().catch(() => undefined);

    const row = await settled(pool, request.replyId);
    expect(row.outcome).toStrictEqual({ state: "stopped" });
    expect(Date.now() - stoppedAt).toBeLessThan(promptlyMs);
    expect(inputs).toHaveLength(1);
  });

  it("fails as unreachable when Soren goes away after its tools were read, and the Reply finishes", async () => {
    const soren = await fakeSoren();
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(async function* (input, call) {
      if (call === 0) {
        await soren.stop();
      }
      yield* searchThenDone(input, call);
    });

    const chunks = await chunksOf(
      await postReply(
        assistantWithLibrary(pool, model, soren.url),
        envelope("Look"),
      ),
    );

    expect(inputs[0]?.tools).toHaveLength(everyTool);
    expect(toolResult(inputs[1])).toBe(
      "That call failed: the library could not be reached.",
    );
    expect(lookups(chunks)).toStrictEqual([failedLookup]);
    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });
});

describe("a Model that keeps calling the library", () => {
  it("is called 8 times, each library call adds one Lookup, and the Reply finishes", async () => {
    const soren = await fakeSoren();
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() =>
      calls("describe_corpus", "{}"),
    );

    const chunks = await chunksOf(
      await postReply(
        assistantWithLibrary(pool, model, soren.url),
        envelope("Everything", { collections: libraryCollections }),
      ),
    );

    expect(inputs).toHaveLength(maxModelCalls);
    expect(soren.calls).toHaveLength(maxModelCalls);
    expect(lookups(chunks)).toStrictEqual(
      Array.from({ length: maxModelCalls }, () => ({
        type: "lookup",
        label: "Looked at what the library holds",
        ok: true,
        passages: [],
      })),
    );
    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });
});
