import { describe, expect, it } from "vitest";
import {
  apiOnSoren,
  fakeSoren,
  postSearch,
  searchBody,
  silentSoren,
} from "./soren";
import { json, sorenHit, sorenSearch } from "./sorenAnswers";

const ok = 200;
const badRequest = 400;
const notFound = 404;
const unprocessable = 422;
const failed = 500;
const badGateway = 502;
const unavailable = 503;
const shortTimeLimitMs = 50;

// Soren's field name that is not camelCase, kept out of the object literals.
const nextCursor = "next_cursor";

const searchUnavailable = { error: "Search is unavailable." };

/** Not a cursor Soren made: base64 of "not-a-cursor". */
const notSorenCursor = Buffer.from("not-a-cursor").toString("base64url");

const { [nextCursor]: _next, ...withoutNextCursor } = sorenSearch();

describe("POST /v0/search: when Soren fails", () => {
  it.each<[string, () => Response | Promise<Response>]>([
    [
      "Soren cannot be reached",
      () => Promise.reject(new TypeError("fetch failed")),
    ],
    [
      "Soren answers 503 with FastAPI's detail",
      () => json({ detail: "database unavailable" }, unavailable),
    ],
    [
      "Soren answers 503 index_missing",
      () =>
        json(
          { error: { code: "index_missing", message: "run soren index" } },
          unavailable,
        ),
    ],
    [
      "Soren answers 422 with a code nanite does not know",
      () => json({ error: { code: "too_slow", message: "no" } }, unprocessable),
    ],
    [
      "Soren answers 422 with FastAPI's detail",
      () => json({ detail: [{ msg: "bad" }] }, unprocessable),
    ],
    ["Soren answers 500", () => json({ detail: "boom" }, failed)],
    ["Soren answers 404", () => json({ detail: "Not Found" }, notFound)],
    ["the body is not JSON", () => new Response("<html>", { status: ok })],
    [
      "the body has no total",
      () => json({ ...sorenSearch(), total: undefined }),
    ],
    ["the body has no next_cursor", () => json(withoutNextCursor)],
    ["the body's facets are null", () => json(sorenSearch({ facets: null }))],
    [
      "a hit's id is not a UUID",
      () => json(sorenSearch({ hits: [sorenHit({ id: "4242" })] })),
    ],
    [
      "a hit has no source",
      () => json(sorenSearch({ hits: [sorenHit({ source: undefined })] })),
    ],
    [
      "a hit has no snippet",
      () => json(sorenSearch({ hits: [sorenHit({ snippet: undefined })] })),
    ],
    [
      "a facet value has no count",
      () =>
        json(
          sorenSearch({
            facets: { ccel: { author: [{ key: "augustine", name: "A" }] } },
          }),
        ),
    ],
  ])("answers 502 when %s", async (_case, answer) => {
    const { soren } = fakeSoren({ searchUnchecked: answer });

    const response = await postSearch(apiOnSoren(soren), searchBody());

    expect(response.status).toBe(badGateway);
    expect(await response.json()).toStrictEqual(searchUnavailable);
  });

  it("answers 502 when Soren's sources have never been read", async () => {
    const { soren } = fakeSoren({
      sources: () => json({ detail: "down" }, unavailable),
    });

    const response = await postSearch(apiOnSoren(soren), searchBody());

    expect(response.status).toBe(badGateway);
    expect(await response.json()).toStrictEqual(searchUnavailable);
  });

  it("answers 502 when Soren does not answer within the time limit", async () => {
    const api = apiOnSoren(silentSoren(), {
      sorenTimeLimitMs: shortTimeLimitMs,
    });

    const response = await postSearch(api, searchBody());

    expect(response.status).toBe(badGateway);
    expect(await response.json()).toStrictEqual(searchUnavailable);
  });

  it("cancels its request to Soren when the time is up", async () => {
    const signals: AbortSignal[] = [];
    const { soren } = fakeSoren({
      searchUnchecked: () =>
        new Promise<Response>(() => {
          // Never settles.
        }),
    });
    const api = apiOnSoren(
      (request) => {
        signals.push(request.signal);
        return soren(request);
      },
      { sorenTimeLimitMs: shortTimeLimitMs },
    );

    await postSearch(api, searchBody());

    // The sources answered (their own time limit has passed since); the
    // search was cancelled.
    expect(signals).toHaveLength(2);
    expect(signals.at(-1)?.aborted).toBe(true);
  });
});

describe("POST /v0/search: Soren's refusals", () => {
  it.each([
    ["empty_query", "Type something to search for."],
    ["unknown_source", "This search names a Collection there is none of."],
    [
      "unknown_filter",
      "This search sets a Filter its Collection does not offer.",
    ],
    ["invalid_value", "This is not a valid search."],
    ["invalid_cursor", "This search's cursor is not one the API made."],
  ])(
    "answers Soren's 422 %s with 400 and the API's own words",
    async (code, error) => {
      const { soren } = fakeSoren({
        searchUnchecked: () =>
          json({ error: { code, message: "Soren's words" } }, unprocessable),
      });

      const response = await postSearch(apiOnSoren(soren), searchBody());

      expect(response.status).toBe(badRequest);
      expect(await response.json()).toStrictEqual({ error });
    },
  );

  it("answers 400 for a cursor Soren did not make, as Soren refuses it", async () => {
    const { soren } = fakeSoren();

    const response = await postSearch(
      apiOnSoren(soren),
      searchBody({ cursor: notSorenCursor }),
    );

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual({
      error: "This search's cursor is not one the API made.",
    });
  });
});

describe("POST /v0/search: the client's signal", () => {
  it("cancels its request to Soren when the client goes away", async () => {
    const client = new AbortController();
    const signals: AbortSignal[] = [];
    const { soren } = fakeSoren({
      searchUnchecked: () => {
        client.abort();
        return new Promise<Response>(() => {
          // Never settles.
        });
      },
    });
    const api = apiOnSoren((request) => {
      signals.push(request.signal);
      return soren(request);
    });

    const response = await postSearch(api, searchBody(), {
      signal: client.signal,
    });

    // The sources are read on their own signal; the search on the client's.
    expect(signals.map((signal) => signal.aborted)).toStrictEqual([
      false,
      true,
    ]);
    expect(response.status).toBe(badGateway);
  });
});
