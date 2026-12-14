import type { Message, ReplyChunk } from "@nanite/use-cases";
import { describe, expect, it, vi } from "vitest";
import { createHttpAssistantApi } from "./httpAssistantApi";
import {
  aliceToken,
  asking,
  assistantOnTheApi,
  bobToken,
  createdAt,
  failed,
  ignore,
  replyTo,
  sentFor,
  storedConversationIds,
  storedOutcome,
  tokenSource,
} from "./test/assistantContract";
import { routesOwnedBy } from "./test/routeOwners";

/** Long enough that a Reply is still streaming when a test stops it. */
const slowWordMs = 60_000;

/** How long the service may take to store a Stop, on a busy machine. */
const storeTimeout = { timeout: 5000 };

const used = new Set<string>();

describe("httpAssistantApi on the API and the Assistant service", () => {
  it("streams a whole Reply, ending with finished", async () => {
    const { assistant } = await assistantOnTheApi(used);

    await expect(
      replyTo(assistant, asking("Grace and peace")),
    ).resolves.toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Grace " },
      { type: "textDelta", text: "and " },
      { type: "textDelta", text: "peace" },
      { type: "partFinished" },
      { type: "finished" },
    ]);
  });

  it("streams a Feature Call", async () => {
    const { assistant } = await assistantOnTheApi(used);

    const chunks = await replyTo(assistant, asking("search for grace"));

    expect(chunks).toContainEqual({
      type: "featureCall",
      name: "search:start",
      args: { query: "grace" },
    });
    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });

  it("streams Thinking as its own Part, and continues after a Message holding it", async () => {
    const { assistant } = await assistantOnTheApi(used);
    const first = asking("think about grace");

    const chunks = await replyTo(assistant, first);

    expect(chunks.slice(0, 2)).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "thinking" },
    ]);
    const shown: Message = {
      id: first.replyId,
      role: "assistant",
      parts: [
        { kind: "thinking", text: "Weighing grace." },
        { kind: "text", text: "I thought about it." },
      ],
      outcome: { state: "finished" },
      createdAt,
    };
    const next = asking("and peace", {
      conversationId: first.conversationId,
      previous: shown,
    });
    await expect(replyTo(assistant, next)).resolves.toContainEqual({
      type: "finished",
    });
  });

  it("continues a Conversation, sending the Message before the new one", async () => {
    const { assistant } = await assistantOnTheApi(used);
    const first = asking("Grace");
    await replyTo(assistant, first);
    const shown: Message = {
      id: first.replyId,
      role: "assistant",
      parts: [{ kind: "text", text: "Grace" }],
      outcome: { state: "finished" },
      createdAt,
    };
    const second = asking("and peace", {
      conversationId: first.conversationId,
      previous: shown,
    });

    const chunks = await replyTo(assistant, second);

    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
  });

  it("reaches the Conversation named by an ID that needs escaping in a path", async () => {
    const { assistant, assistantPool } = await assistantOnTheApi(used);
    const conversationId = "c/1 ?#%";

    const chunks = await replyTo(
      assistant,
      asking("Grace", { conversationId }),
    );

    expect(chunks.at(-1)).toStrictEqual({ type: "finished" });
    await expect(storedConversationIds(assistantPool)).resolves.toStrictEqual([
      conversationId,
    ]);
  });

  it("ends without failed when stopped, and the service stores the Reply as stopped", async () => {
    const { assistant, assistantPool } = await assistantOnTheApi(used, {
      model: { startWaitMs: 0, wordWaitMs: slowWordMs },
    });
    const request = asking("Grace and peace");
    const stop = new AbortController();
    const chunks: ReplyChunk[] = [];

    for await (const chunk of assistant.reply(request, stop.signal)) {
      chunks.push(chunk);
      if (chunk.type === "textDelta") {
        stop.abort();
      }
    }

    expect(chunks).toStrictEqual([
      { type: "started" },
      { type: "partStarted", kind: "text" },
      { type: "textDelta", text: "Grace " },
    ]);
    // The service stores the Stop once it sees the abort, after the stream ends.
    await vi.waitFor(async () => {
      await expect(
        storedOutcome(assistantPool, request.replyId),
      ).resolves.toStrictEqual({ state: "stopped" });
    }, storeTimeout);
  });

  it("ends with failed, and sends nothing, when there is no access token", async () => {
    const sent: string[] = [];
    const { assistant } = await assistantOnTheApi(used, {
      token: undefined,
      sent,
    });
    const request = asking("Grace");

    await expect(replyTo(assistant, request)).resolves.toStrictEqual([
      failed(`${sentFor(request)} was not sent: there is no access token.`),
    ]);
    expect(sent).toStrictEqual([]);
  });

  it("ends with failed when the API refuses the token (401)", async () => {
    const { assistant } = await assistantOnTheApi(used, {
      token: "someone-elses-token",
    });
    const request = asking("Grace");

    await expect(replyTo(assistant, request)).resolves.toStrictEqual([
      failed(`${sentFor(request)} failed with 401: Sign in to use the API.`),
    ]);
  });

  it("ends with failed when the Conversation belongs to another User (404)", async () => {
    const { assistant, as } = await assistantOnTheApi(used);
    const alices = asking("Grace");
    await replyTo(assistant, alices);
    const bobs = asking("Peace", { conversationId: alices.conversationId });

    await expect(replyTo(as(bobToken), bobs)).resolves.toStrictEqual([
      failed(`${sentFor(bobs)} failed with 404: No such Conversation.`),
    ]);
  });

  it("ends with failed when the Message was already sent (409)", async () => {
    const { assistant } = await assistantOnTheApi(used);
    const request = asking("Grace");
    await replyTo(assistant, request);

    await expect(replyTo(assistant, request)).resolves.toStrictEqual([
      failed(
        `${sentFor(request)} failed with 409: This Message was already sent.`,
      ),
    ]);
  });

  it("ends with failed when the API cannot reach the Assistant service (502)", async () => {
    const { assistant } = await assistantOnTheApi(used, {
      assistant: () => Promise.reject(new TypeError("fetch failed")),
      // The API logs the failure; no test asserts on what a service logs.
      log: ignore,
    });
    const request = asking("Grace");

    await expect(replyTo(assistant, request)).resolves.toStrictEqual([
      failed(
        `${sentFor(request)} failed with 502: The Assistant is unavailable.`,
      ),
    ]);
  });
});

/** NDJSON: each value as JSON on a line of its own. */
function ndjson(...lines: readonly unknown[]): string {
  return lines.map((line) => `${JSON.stringify(line)}\n`).join("");
}

/** The Assistant adapter on a `fetch` that answers 200 with `body`. */
function assistantAnswering(body: string) {
  return createHttpAssistantApi({
    baseUrl: "http://api.test",
    accessToken: tokenSource(aliceToken),
    fetch: () => Promise.resolve(new Response(body, { status: 200 })),
  });
}

// What the API never sends, so only a stand-in `fetch` can reach it.
describe("httpAssistantApi", () => {
  const request = asking("Grace");
  const cannotRead = `${sentFor(request)} sent a line this app cannot read as a Reply chunk`;

  it("ends with failed when the request cannot be sent", async () => {
    const assistant = createHttpAssistantApi({
      baseUrl: "http://api.test",
      accessToken: tokenSource(aliceToken),
      fetch: () => Promise.reject(new TypeError("fetch failed")),
    });

    await expect(replyTo(assistant, request)).resolves.toStrictEqual([
      failed(`${sentFor(request)} could not be sent: TypeError: fetch failed`),
    ]);
  });

  it("ends with failed at a line that is not JSON", async () => {
    const body = `${ndjson({ type: "started" })}<html>\n${ndjson({ type: "finished" })}`;

    await expect(
      replyTo(assistantAnswering(body), request),
    ).resolves.toStrictEqual([
      { type: "started" },
      failed(`${cannotRead}: the line is not JSON.`),
    ]);
  });

  it("ends with failed at a line that fails its chunk's schema", async () => {
    const body = ndjson(
      { type: "started" },
      { type: "textDelta", text: 3 },
      { type: "finished" },
    );

    await expect(
      replyTo(assistantAnswering(body), request),
    ).resolves.toStrictEqual([
      { type: "started" },
      failed(
        `${cannotRead}:\n✖ Invalid input: expected string, received number\n  → at text`,
      ),
    ]);
  });

  it("skips a chunk of a type this app does not know", async () => {
    const body = ndjson(
      { type: "started" },
      { type: "thinking", text: "Hmm" },
      { type: "finished" },
    );

    await expect(
      replyTo(assistantAnswering(body), request),
    ).resolves.toStrictEqual([{ type: "started" }, { type: "finished" }]);
  });
});

// Must stay the last test in the file: tests in one file run in the order they
// are defined, and this one reads what every test before it used. Run alone
// (`-t`) or after a failure above, it reports routes as unused that are not.
describe("httpAssistantApi and the API", () => {
  it("uses every route it owns", () => {
    expect(
      routesOwnedBy("assistant").filter((route) => !used.has(route)),
    ).toStrictEqual([]);
  });
});
