import type { ReplyChunk } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { hello } from "../memory/testRequests";
import { createHttpAssistantApi } from "./httpAssistantApi";

// What only a stand-in `fetch` can produce: bodies that arrive in pieces or
// fail part-way. The contract test runs the adapter on the API.

const encoder = new TextEncoder();
const sent = "POST /v0/conversations/c-1/replies";

/** The first byte of a two-byte UTF-8 character, such as "é". */
const leadByte = 0xc3;

function failed(detail: string): ReplyChunk {
  return { type: "failed", error: { kind: "unavailable", detail } };
}

/** NDJSON: each value as JSON on a line of its own. */
function ndjson(...lines: readonly unknown[]): string {
  return lines.map((line) => `${JSON.stringify(line)}\n`).join("");
}

/** Every chunk of `stream`, read to its end. */
async function chunksOf(
  stream: AsyncIterable<ReplyChunk>,
): Promise<ReplyChunk[]> {
  const chunks: ReplyChunk[] = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return chunks;
}

/** A body that sends each of `reads` as one read, then ends. */
function bodyOf(
  reads: readonly (string | Uint8Array)[],
): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const read of reads) {
        controller.enqueue(
          typeof read === "string" ? encoder.encode(read) : read,
        );
      }
      controller.close();
    },
  });
}

/** The Reply to `hello` from a `fetch` that answers 200 with `body`. */
async function replyFrom(
  body: ReadableStream<Uint8Array> | string,
): Promise<ReplyChunk[]> {
  const assistant = createHttpAssistantApi({
    baseUrl: "http://api.test",
    accessToken: () => Promise.resolve("a-token"),
    fetch: () =>
      Promise.resolve(
        new Response(typeof body === "string" ? bodyOf([body]) : body, {
          status: 200,
        }),
      ),
  });
  return await chunksOf(assistant.reply(hello, new AbortController().signal));
}

describe("httpAssistantApi", () => {
  it("sends the Reply request as JSON, with the token, to the Conversation's replies", async () => {
    const requests: Request[] = [];
    const assistant = createHttpAssistantApi({
      baseUrl: "http://api.test//",
      accessToken: () => Promise.resolve("a-token"),
      fetch: (input, init) => {
        requests.push(new Request(input, init));
        return Promise.resolve(
          new Response(ndjson({ type: "finished" }), { status: 200 }),
        );
      },
    });

    await chunksOf(
      assistant.reply(
        { ...hello, conversationId: "c/1 ?" },
        new AbortController().signal,
      ),
    );

    const [request] = requests;
    expect(requests).toHaveLength(1);
    expect(request?.method).toBe("POST");
    expect(request?.url).toBe(
      "http://api.test/v0/conversations/c%2F1%20%3F/replies",
    );
    expect(request?.headers.get("authorization")).toBe("Bearer a-token");
    expect(request?.headers.get("content-type")).toBe("application/json");
    await expect(request?.json()).resolves.toStrictEqual({
      replyId: hello.replyId,
      message: hello.message,
      previous: null,
    });
  });

  it("reads a line split across reads, even inside a character", async () => {
    const accented = encoder.encode(ndjson({ type: "textDelta", text: "é" }));
    const splitAt = accented.indexOf(leadByte) + 1;
    const twoLines = ndjson(
      { type: "started" },
      { type: "textDelta", text: "Grace " },
    );
    const splitLineAt = twoLines.indexOf("Delta");

    await expect(
      replyFrom(
        bodyOf([
          twoLines.slice(0, splitLineAt),
          twoLines.slice(splitLineAt),
          accented.slice(0, splitAt),
          accented.slice(splitAt),
          ndjson({ type: "finished" }),
        ]),
      ),
    ).resolves.toStrictEqual([
      { type: "started" },
      { type: "textDelta", text: "Grace " },
      { type: "textDelta", text: "é" },
      { type: "finished" },
    ]);
  });

  it("reads a last line that has no line break after it", async () => {
    const body = ndjson({ type: "started" }, { type: "finished" }).trimEnd();

    await expect(replyFrom(body)).resolves.toStrictEqual([
      { type: "started" },
      { type: "finished" },
    ]);
  });

  it("stops after finished, reading nothing after it", async () => {
    const body = ndjson(
      { type: "finished" },
      { type: "textDelta", text: "late" },
    );

    await expect(replyFrom(body)).resolves.toStrictEqual([
      { type: "finished" },
    ]);
  });

  it("just ends when the body ends with no finished or failed", async () => {
    const body = ndjson({ type: "started" }, { type: "textDelta", text: "Gr" });

    await expect(replyFrom(body)).resolves.toStrictEqual([
      { type: "started" },
      { type: "textDelta", text: "Gr" },
    ]);
  });

  it("ends with failed when the body ends part-way through a line", async () => {
    const body = ndjson({ type: "started" }, { type: "textDelta", text: "Gr" });
    const cutOff = body.slice(0, body.indexOf("Gr"));

    await expect(replyFrom(cutOff)).resolves.toStrictEqual([
      { type: "started" },
      failed(
        `${sent} sent a line this app cannot read as a Reply chunk: the line is not JSON.`,
      ),
    ]);
  });

  it("ends with failed when the body fails part-way through", async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(ndjson({ type: "started" })));
      },
      pull(controller) {
        controller.error(new TypeError("network error"));
      },
    });

    await expect(replyFrom(body)).resolves.toStrictEqual([
      { type: "started" },
      failed(`${sent} could not be read: TypeError: network error`),
    ]);
  });

  it("passes on a Thinking Part with its deltas", async () => {
    const chunks = [
      { type: "started" },
      { type: "partStarted", kind: "thinking" },
      { type: "textDelta", text: "Weighing it" },
      { type: "partFinished" },
      { type: "finished" },
    ];

    await expect(replyFrom(ndjson(...chunks))).resolves.toStrictEqual(chunks);
  });

  it("skips a Part of a kind this app does not know, with its deltas", async () => {
    const body = ndjson(
      { type: "started" },
      { type: "partStarted", kind: "hologram" },
      { type: "textDelta", text: "unseen" },
      { type: "partFinished" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Grace" },
      { type: "partFinished" },
      { type: "finished" },
    );

    await expect(replyFrom(body)).resolves.toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Grace" },
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("ends with failed when the browser's own fetch cannot send", async () => {
    // No `fetch` option: Chromium's own, which nothing listens for on port 1.
    const assistant = createHttpAssistantApi({
      baseUrl: "http://127.0.0.1:1",
      accessToken: () => Promise.resolve("a-token"),
    });

    await expect(
      chunksOf(assistant.reply(hello, new AbortController().signal)),
    ).resolves.toStrictEqual([
      failed(`${sent} could not be sent: TypeError: Failed to fetch`),
    ]);
  });

  it("ends with failed and the API's error for a status that is not 2xx", async () => {
    const assistant = createHttpAssistantApi({
      baseUrl: "http://api.test",
      accessToken: () => Promise.resolve("a-token"),
      fetch: () =>
        Promise.resolve(
          Response.json(
            { error: "The Assistant is unavailable." },
            { status: 502 },
          ),
        ),
    });

    await expect(
      chunksOf(assistant.reply(hello, new AbortController().signal)),
    ).resolves.toStrictEqual([
      failed(`${sent} failed with 502: The Assistant is unavailable.`),
    ]);
  });
});
