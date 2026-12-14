import { describe, expect, it } from "vitest";
import {
  apiOnSoren,
  get,
  json,
  recordingSoren,
  searchPath,
  silentSoren,
  sorenHit,
  sorenSearch,
} from "./soren";

const ok = 200;
const notFound = 404;
const failed = 500;
const badGateway = 502;
const unavailable = 503;
const shortTimeLimitMs = 50;

// Soren's field name that is not camelCase, kept out of the object literals.
const nextOffset = "next_offset";

const searchUnavailable = { error: "Search is unavailable." };

const { [nextOffset]: _next, ...withoutNextOffset } = sorenSearch();

describe("GET /v0/search: when Soren fails", () => {
  it.each<[string, () => Response | Promise<Response>]>([
    [
      "Soren cannot be reached",
      () => Promise.reject(new TypeError("fetch failed")),
    ],
    [
      "Soren answers 503",
      () => json({ detail: "search tables missing" }, unavailable),
    ],
    ["Soren answers 500", () => json({ detail: "boom" }, failed)],
    ["Soren answers 404", () => json({ detail: "Not Found" }, notFound)],
    ["the body is not JSON", () => new Response("<html>", { status: ok })],
    [
      "the body has no total",
      () => json({ ...sorenSearch(), total: undefined }),
    ],
    ["the body has no next_offset", () => json(withoutNextOffset)],
    ["the body has no facets", () => json(sorenSearch({ facets: null }))],
    [
      "a hit's id is a row number",
      () => json(sorenSearch({ hits: [sorenHit({ id: 4242 })] })),
    ],
    [
      "a hit's id is a string but not a UUID",
      () => json(sorenSearch({ hits: [sorenHit({ id: "4242" })] })),
    ],
    [
      "a hit has no snippet",
      () => json(sorenSearch({ hits: [sorenHit({ snippet: undefined })] })),
    ],
    [
      "a family has no count",
      () =>
        json(
          sorenSearch({
            facets: {
              authors: [],
              eras: [],
              traditions: [
                {
                  key: "protestant",
                  name: "Protestant",
                  count: 1,
                  families: [{ key: "anglican", name: "Anglican" }],
                },
              ],
            },
          }),
        ),
    ],
  ])("answers 502 when %s", async (_case, answer) => {
    const { soren } = recordingSoren(answer);

    const response = await get(apiOnSoren(soren), searchPath({ q: "grace" }));

    expect(response.status).toBe(badGateway);
    expect(await response.json()).toStrictEqual(searchUnavailable);
  });

  it("answers 502 when Soren does not answer within the time limit", async () => {
    const api = apiOnSoren(silentSoren(), {
      sorenTimeLimitMs: shortTimeLimitMs,
    });

    const response = await get(api, searchPath({ q: "grace" }));

    expect(response.status).toBe(badGateway);
    expect(await response.json()).toStrictEqual(searchUnavailable);
  });

  it("cancels its request to Soren when the time is up", async () => {
    const signals: AbortSignal[] = [];
    const api = apiOnSoren(
      (request) => {
        signals.push(request.signal);
        return new Promise<Response>(() => {
          // Never settles.
        });
      },
      { sorenTimeLimitMs: shortTimeLimitMs },
    );

    await get(api, searchPath({ q: "grace" }));

    expect(signals.map((signal) => signal.aborted)).toStrictEqual([true]);
  });
});
