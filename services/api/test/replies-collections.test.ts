import { describe, expect, it } from "vitest";
import { collections, collectionsIn } from "./collections";
import {
  apiWith,
  finished,
  ndjsonResponse,
  post,
  recordingAssistant,
  replyRequest,
  started,
} from "./replies";
import { fakeSoren, get, silentSoren } from "./soren";

const ok = 200;

/** The Manifest's wait for Soren, which a Reply request's must not exceed by much. */
const manifestWaitMs = 2000;
/** Soren's time limit, which a Reply request must not wait out. */
const sorenTimeLimitMs = 10_000;
/** How early a timer may fire, and how late a busy machine may answer. */
const earlyMs = 50;
const lateMs = 1500;

/** The Collections in each envelope that reached the Assistant. */
function sentCollections(
  received: readonly { readonly body: unknown }[],
): unknown[] {
  return received.map(
    ({ body }) => (body as { collections: unknown }).collections,
  );
}

// What Search can open goes with every Reply request, from the Manifest's cache.
describe("POST /v0/conversations/:conversationId/replies: the Collections", () => {
  it("sends the Assistant the Manifest's Collections, as GET /v0/manifest lists them, from the same cache", async () => {
    const { soren, calls } = fakeSoren();
    const { assistant, received } = recordingAssistant(() =>
      ndjsonResponse(started + finished),
    );
    const api = apiWith(assistant, { soren });

    const manifest = await collectionsIn(await get(api, "/v0/manifest"));
    await post(api, JSON.stringify(replyRequest));

    expect(sentCollections(received)).toStrictEqual([manifest.collections]);
    expect(manifest.collections).toStrictEqual(collections);
    // The Reply request read the list the Manifest read: Soren was asked once.
    expect(calls).toHaveLength(1);
  });

  it("reads Soren's sources for a Reply request that comes first", async () => {
    const { soren, calls } = fakeSoren();
    const { assistant, received } = recordingAssistant(() =>
      ndjsonResponse(started + finished),
    );

    await post(apiWith(assistant, { soren }), JSON.stringify(replyRequest));

    expect(sentCollections(received)).toStrictEqual([collections]);
    expect(calls).toStrictEqual([
      { method: "GET", path: "/api/sources", body: undefined },
    ]);
  });

  it("sends no Collections when Soren cannot be reached", async () => {
    const { soren } = fakeSoren({
      sources: () => Promise.reject(new TypeError("fetch failed")),
    });
    const { assistant, received } = recordingAssistant(() =>
      ndjsonResponse(started + finished),
    );

    const response = await post(
      apiWith(assistant, { soren }),
      JSON.stringify(replyRequest),
    );

    expect(response.status).toBe(ok);
    expect(sentCollections(received)).toStrictEqual([[]]);
  });

  it(
    "waits for a Soren that never answers no longer than the Manifest does, then sends no Collections",
    async () => {
      const { assistant, received } = recordingAssistant(() =>
        ndjsonResponse(started + finished),
      );
      const api = apiWith(assistant, {
        soren: silentSoren(),
        sorenTimeLimitMs,
      });
      const sentAt = performance.now();

      const response = await post(api, JSON.stringify(replyRequest));
      const waitedMs = performance.now() - sentAt;

      expect(response.status).toBe(ok);
      expect(sentCollections(received)).toStrictEqual([[]]);
      expect(waitedMs).toBeGreaterThanOrEqual(manifestWaitMs - earlyMs);
      expect(waitedMs).toBeLessThan(manifestWaitMs + lateMs);
    },
    sorenTimeLimitMs,
  );
});
