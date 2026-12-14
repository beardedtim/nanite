import { describe, expect, it } from "vitest";
import {
  apiWith,
  encoder,
  finished,
  ndjson,
  ndjsonResponse,
  post,
  recordingAssistant,
  replyRequest,
  started,
} from "./replies";

const ok = 200;
const conflict = 409;
const badGateway = 502;

const textDelta = '{"type":"textDelta","text":"Grace "}\n';

/** A body that sends `started` and stays open until the request ends. */
function neverFinishing(): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(started));
    },
  });
}

// What the route does with the Assistant service's answer, or its absence.
describe("POST /v0/conversations/:conversationId/replies, answered", () => {
  it("passes the Assistant's status, content type and NDJSON body through", async () => {
    const { assistant } = recordingAssistant(() =>
      ndjsonResponse(started + textDelta + finished),
    );

    const response = await post(
      apiWith(assistant),
      JSON.stringify(replyRequest),
    );

    expect(response.status).toBe(ok);
    expect(response.headers.get("content-type")).toBe(ndjson);
    expect(await response.text()).toBe(started + textDelta + finished);
  });

  it("passes an error the Assistant answers through, status and body", async () => {
    const { assistant } = recordingAssistant(() =>
      Response.json(
        { error: "This Message was already sent." },
        { status: conflict },
      ),
    );

    const response = await post(
      apiWith(assistant),
      JSON.stringify(replyRequest),
    );

    expect(response.status).toBe(conflict);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(await response.json()).toStrictEqual({
      error: "This Message was already sent.",
    });
  });

  it("streams the Reply: the first line arrives before the Assistant has finished", async () => {
    let assistantFinished = false;
    // The stand-in finishes on its own after a while, so a route that waited
    // for the whole body would show the first line only after it.
    const finishAfterMs = 500;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(started));
        setTimeout(() => {
          assistantFinished = true;
          controller.enqueue(encoder.encode(finished));
          controller.close();
        }, finishAfterMs);
      },
    });
    const { assistant } = recordingAssistant(() => ndjsonResponse(body));

    const response = await post(
      apiWith(assistant),
      JSON.stringify(replyRequest),
    );
    const reader = (response.body as ReadableStream<Uint8Array>).getReader();
    const first = await reader.read();

    expect(new TextDecoder().decode(first.value)).toBe(started);
    expect(assistantFinished).toBe(false);
    await reader.cancel();
  });

  it("answers 502 when the Assistant cannot be reached", async () => {
    const api = apiWith(() => Promise.reject(new TypeError("fetch failed")));

    const response = await post(api, JSON.stringify(replyRequest));

    expect(response.status).toBe(badGateway);
    expect(response.headers.get("content-type")).toBe("application/json");
    expect(await response.json()).toStrictEqual({
      error: "The Assistant is unavailable.",
    });
  });

  it("aborts the request to the Assistant when the client aborts while the Reply streams", async () => {
    const { assistant, received } = recordingAssistant(() =>
      ndjsonResponse(neverFinishing()),
    );
    const client = new AbortController();

    const response = await post(
      apiWith(assistant),
      JSON.stringify(replyRequest),
      { signal: client.signal },
    );
    expect(response.status).toBe(ok);
    expect(received[0]?.signal.aborted).toBe(false);
    client.abort();

    expect(received[0]?.signal.aborted).toBe(true);
  });

  it("aborts the request to the Assistant when the client aborts before it answers", async () => {
    const signals: AbortSignal[] = [];
    // Answers only when its request is aborted, by failing, as `fetch` does.
    const api = apiWith(
      (request) =>
        new Promise((_resolve, reject) => {
          signals.push(request.signal);
          request.signal.addEventListener("abort", () => {
            reject(request.signal.reason);
          });
        }),
    );
    const client = new AbortController();

    const answered = post(api, JSON.stringify(replyRequest), {
      signal: client.signal,
    });
    await expect.poll(() => signals.length).toBe(1);
    client.abort();
    await answered;

    expect(signals[0]?.aborted).toBe(true);
  });
});
