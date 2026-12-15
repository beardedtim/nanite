// The library's tools and `instructions` are read from Soren at most every 5
// minutes, by one read that concurrent Replies share; a failed read keeps the
// last good one, and Soren is asked again 30 seconds later at the soonest.
import { describe, expect, it, vi } from "vitest";
import { freshDatabase } from "./database";
import { assistantWithLibrary, fakeSoren, offeredNames } from "./library";
import { chunksOf, envelope, postReply, recordingModel, says } from "./support";

const fiveMinutes = 300_000;
const thirtySeconds = 30_000;

/**
 * Long enough for a background read of the fake, which takes milliseconds,
 * to have listed its tools, so a test can check that none was started.
 */
const backgroundReadMs = 250;

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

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

/** The service with the library at `url` on `time`, and what each Model call was offered. */
async function serviceOn(url: string, time?: ReturnType<typeof clock>) {
  const pool = await freshDatabase();
  const { model, inputs } = recordingModel(() => says("Hello."));
  const app = assistantWithLibrary(
    pool,
    model,
    url,
    time === undefined ? {} : { now: time.now },
  );
  /** Sends a Reply in a new Conversation and returns the tools its Model call was offered. */
  const reply = async (): Promise<string[]> => {
    await chunksOf(await postReply(app, envelope("Hi")));
    return offeredNames(inputs.at(-1));
  };
  return { reply };
}

const everyTool = [
  "open_search",
  "search_passages",
  "read_passage",
  "find_authors",
  "describe_corpus",
];

describe("the library's cache", () => {
  it("reads Soren again only once its tools are 5 minutes old", async () => {
    const time = clock();
    const soren = await fakeSoren();
    const { reply } = await serviceOn(soren.url, time);

    await reply();
    time.pass(fiveMinutes - 1);
    await reply();
    await pause(backgroundReadMs);
    expect(soren.toolLists()).toBe(1);

    time.pass(1);
    expect(await reply()).toStrictEqual(everyTool);
    // The refresh runs in the background; the Reply did not wait for it.
    await vi.waitFor(() => {
      expect(soren.toolLists()).toBe(2);
    });
  });

  it("reads Soren once for Replies that come at the same time", async () => {
    const soren = await fakeSoren();
    const { reply } = await serviceOn(soren.url);

    const offered = await Promise.all([reply(), reply(), reply()]);

    expect(offered).toStrictEqual([everyTool, everyTool, everyTool]);
    expect(soren.toolLists()).toBe(1);
  });

  it("keeps the last good tools when a later read fails", async () => {
    const time = clock();
    const soren = await fakeSoren();
    const { reply } = await serviceOn(soren.url, time);
    await reply();
    time.pass(fiveMinutes);
    soren.setDown(true);
    const requestsBefore = soren.requests();

    // This Reply starts the refresh in the background, which fails.
    expect(await reply()).toStrictEqual(everyTool);
    await vi.waitFor(() => {
      expect(soren.requests()).toBeGreaterThan(requestsBefore);
    });
    await pause(backgroundReadMs);

    expect(await reply()).toStrictEqual(everyTool);
  });

  it("asks a Soren that failed again 30 seconds later, not sooner", async () => {
    const time = clock();
    const soren = await fakeSoren();
    soren.setDown(true);
    const { reply } = await serviceOn(soren.url, time);
    expect(await reply()).toStrictEqual(["open_search"]);
    soren.setDown(false);

    time.pass(thirtySeconds - 1);
    expect(await reply()).toStrictEqual(["open_search"]);
    expect(soren.toolLists()).toBe(0);

    time.pass(1);
    expect(await reply()).toStrictEqual(everyTool);
    expect(soren.toolLists()).toBe(1);
  });
});
