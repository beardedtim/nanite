import type { ReplyChunk } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { hello } from "../memory/testRequests";
import { createHttpAssistantApi } from "./httpAssistantApi";

// Stopping a Reply at each point a stand-in `fetch` can reach: before it is
// sent, while it is sent, and while its body is read. A Stop is not a
// failure, so the stream returns with nothing more and never rejects.

const encoder = new TextEncoder();
const started = encoder.encode('{"type":"started"}\n');

function aborted(): DOMException {
  return new DOMException("The user aborted a request.", "AbortError");
}

/** The Assistant adapter on a `fetch` that answers 200 with `body`. */
function assistantAnswering(body: ReadableStream<Uint8Array>) {
  return createHttpAssistantApi({
    baseUrl: "http://api.test",
    accessToken: () => Promise.resolve("a-token"),
    fetch: () => Promise.resolve(new Response(body, { status: 200 })),
  });
}

/** Reads the Reply to `hello`, calling `onChunk` after each chunk. */
async function readStopping(
  assistant: ReturnType<typeof createHttpAssistantApi>,
  stop: AbortController,
  onChunk: () => void = () => stop.abort(),
): Promise<ReplyChunk[]> {
  const chunks: ReplyChunk[] = [];
  for await (const chunk of assistant.reply(hello, stop.signal)) {
    chunks.push(chunk);
    onChunk();
  }
  return chunks;
}

describe("httpAssistantApi when stopped", () => {
  it("sends nothing when the signal has already aborted", async () => {
    const sent: string[] = [];
    const assistant = createHttpAssistantApi({
      baseUrl: "http://api.test",
      accessToken: () => Promise.resolve("a-token"),
      fetch: (input, init) => {
        sent.push(new Request(input, init).url);
        return Promise.resolve(new Response("", { status: 200 }));
      },
    });

    const stop = new AbortController();
    stop.abort();

    await expect(readStopping(assistant, stop)).resolves.toStrictEqual([]);
    expect(sent).toStrictEqual([]);
  });

  it("ends with no failed when fetch rejects because of the abort", async () => {
    const stop = new AbortController();
    const assistant = createHttpAssistantApi({
      baseUrl: "http://api.test",
      accessToken: () => Promise.resolve("a-token"),
      fetch: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(aborted()));
          stop.abort();
        }),
    });

    await expect(readStopping(assistant, stop)).resolves.toStrictEqual([]);
  });

  it("ends, cancelling the body, when stopped while it waits for the next read", async () => {
    const stop = new AbortController();
    let cancelled = false;
    // Sends one line, then nothing, until it is cancelled.
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(started);
      },
      cancel() {
        cancelled = true;
      },
    });

    await expect(
      readStopping(assistantAnswering(body), stop, () => {
        // The next read is under way when the Stop comes.
        setTimeout(() => stop.abort(), 0);
      }),
    ).resolves.toStrictEqual([{ type: "started" }]);
    expect(cancelled).toBe(true);
  });

  it("sends nothing more after the abort, even what it has already read", async () => {
    const stop = new AbortController();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        // Three lines in one read.
        const lines = [
          { type: "started" },
          { type: "partFinished" },
          { type: "finished" },
        ].map((line) => `${JSON.stringify(line)}\n`);
        controller.enqueue(encoder.encode(lines.join("")));
        controller.close();
      },
    });

    await expect(
      readStopping(assistantAnswering(body), stop),
    ).resolves.toStrictEqual([{ type: "started" }]);
  });

  it("ends with no failed when the body fails because of the abort", async () => {
    const stop = new AbortController();
    // As a browser's `fetch` does: the abort fails the read under way.
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(started);
        stop.signal.addEventListener("abort", () =>
          controller.error(aborted()),
        );
      },
    });

    await expect(
      readStopping(assistantAnswering(body), stop, () => {
        // The next read is under way when the Stop comes.
        setTimeout(() => stop.abort(), 0);
      }),
    ).resolves.toStrictEqual([{ type: "started" }]);
  });
});
