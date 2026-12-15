// How long a Reply waits on Soren before its first Model call: never, with a
// good read in hand; with none yet, at most a short while, or until the Reply
// is stopped. A Soren that accepts connections and never answers stands in
// for a hung one.
import { describe, expect, it, vi } from "vitest";
import { freshDatabase } from "./database";
import { assistantWithLibrary, fakeSoren, offeredNames } from "./library";
import {
  chunksOf,
  envelope,
  postReply,
  recordingModel,
  says,
  settled,
} from "./support";

const fiveMinutes = 300_000;

/** `open_search` and Soren's four tools. */
const everyTool = 5;

/** The first read's wait, shortened from 2 seconds. */
const firstReadWaitMs = 300;

/** Well inside the read's 10-second time limit. */
const promptlyMs = 2000;

/** A clock a test moves by hand. */
function clock() {
  let now = 0;
  return {
    now: () => now,
    pass: (ms: number) => {
      now += ms;
    },
  };
}

describe("a Reply waiting on Soren", () => {
  it("with no good read yet, waits only a short while, then goes on with `open_search` only", async () => {
    const soren = await fakeSoren();
    soren.setHanging(true);
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));
    const app = assistantWithLibrary(pool, model, soren.url, {
      firstReadWaitMs,
    });
    const startedAt = Date.now();

    const chunks = await chunksOf(await postReply(app, envelope("Hi")));

    expect(Date.now() - startedAt).toBeLessThan(promptlyMs);
    expect(offeredNames(inputs[0])).toStrictEqual(["open_search"]);
    expect(inputs[0]?.systemPrompt).toContain(
      "The library cannot be reached now",
    );
    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });

  it("with a good read in hand and a refresh due, does not wait, and gets the tools it had", async () => {
    const time = clock();
    const soren = await fakeSoren();
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));
    const app = assistantWithLibrary(pool, model, soren.url, {
      now: time.now,
    });
    await chunksOf(await postReply(app, envelope("Hi")));
    time.pass(fiveMinutes);
    soren.setHanging(true);
    const startedAt = Date.now();

    await chunksOf(await postReply(app, envelope("Hi again")));

    expect(Date.now() - startedAt).toBeLessThan(promptlyMs);
    expect(offeredNames(inputs[1])).toHaveLength(everyTool);
  });

  it("when stopped while it waits, ends `stopped` at once, and the Model is never called", async () => {
    const soren = await fakeSoren();
    soren.setHanging(true);
    const pool = await freshDatabase();
    const { model, inputs } = recordingModel(() => says("Hello."));
    // A wait longer than the test, so only the Stop can end it.
    const app = assistantWithLibrary(pool, model, soren.url, {
      firstReadWaitMs: 60_000,
    });
    const request = envelope("Hi");
    const stop = new AbortController();
    const response = await postReply(app, request, stop.signal);
    await vi.waitFor(() => {
      expect(soren.requests()).toBeGreaterThan(0);
    });
    const stoppedAt = Date.now();

    stop.abort();
    await response.body?.cancel().catch(() => undefined);

    const row = await settled(pool, request.replyId);
    expect(row.outcome).toStrictEqual({ state: "stopped" });
    expect(Date.now() - stoppedAt).toBeLessThan(promptlyMs);
    expect(inputs).toHaveLength(0);
  });
});
