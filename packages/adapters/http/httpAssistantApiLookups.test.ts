import type { ReplyChunk } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { hello } from "../memory/testRequests";
import { createHttpAssistantApi } from "./httpAssistantApi";

// Lookups on an NDJSON body from a stand-in `fetch`. The contract test runs
// the adapter on the API.

const sent = "POST /v0/conversations/c-1/replies";

function failed(detail: string): ReplyChunk {
  return { type: "failed", error: { kind: "unavailable", detail } };
}

/** NDJSON: each value as JSON on a line of its own. */
function ndjson(...lines: readonly unknown[]): string {
  return lines.map((line) => `${JSON.stringify(line)}\n`).join("");
}

/** Every chunk of the Reply to `hello` from a `fetch` that answers 200 with `body`. */
async function replyFrom(body: string): Promise<ReplyChunk[]> {
  const assistant = createHttpAssistantApi({
    baseUrl: "http://api.test",
    accessToken: () => Promise.resolve("a-token"),
    fetch: () => Promise.resolve(new Response(body, { status: 200 })),
  });
  const chunks: ReplyChunk[] = [];
  for await (const chunk of assistant.reply(
    hello,
    new AbortController().signal,
  )) {
    chunks.push(chunk);
  }
  return chunks;
}

describe("httpAssistantApi: Lookups", () => {
  it("reads a lookup line, whole, into a lookup chunk, dropping fields it does not know", async () => {
    const passage = {
      collectionId: "writings",
      id: "0b6e2f1c-6f43-4a3c-9a55-1f1d2b0c9e01",
      where: "Confessions › Book I › Chapter 1",
    };
    const body = ndjson(
      { type: "started" },
      {
        type: "lookup",
        label: "Searched “grace” in Writings: 214 matches",
        ok: true,
        passages: [{ ...passage, score: 0.9 }],
        tool: "search_passages",
      },
      {
        type: "lookup",
        label: "Could not search the library",
        ok: false,
        passages: [],
      },
      { type: "finished" },
    );

    await expect(replyFrom(body)).resolves.toStrictEqual([
      { type: "started" },
      {
        type: "lookup",
        label: "Searched “grace” in Writings: 214 matches",
        ok: true,
        passages: [passage],
      },
      {
        type: "lookup",
        label: "Could not search the library",
        ok: false,
        passages: [],
      },
      { type: "finished" },
    ]);
  });

  it("ends with failed at a lookup line that fails its schema", async () => {
    const body = ndjson(
      { type: "started" },
      { type: "lookup", label: "Searched", ok: "yes", passages: [] },
      { type: "finished" },
    );

    await expect(replyFrom(body)).resolves.toStrictEqual([
      { type: "started" },
      failed(
        `${sent} sent a line this app cannot read as a Reply chunk:\n✖ Invalid input: expected boolean, received string\n  → at ok`,
      ),
    ]);
  });

  it("still skips a chunk of a type this app does not know", async () => {
    const body = ndjson(
      { type: "started" },
      { type: "toolProgress", label: "Searching…" },
      { type: "finished" },
    );

    await expect(replyFrom(body)).resolves.toStrictEqual([
      { type: "started" },
      { type: "finished" },
    ]);
  });
});
