import { describe, expect, it } from "vitest";
import {
  apiOnSoren,
  asked,
  get,
  json,
  recordingSoren,
  searchPath,
  sorenNeverCalled,
  sorenSearch,
} from "./soren";

const badRequest = 400;
const unauthorized = 401;
const unprocessable = 422;
const badGateway = 502;

// The longest cursor is 6 digits.
const tooLongCursor = "1234567";

const invalidSearch = { error: "This is not a valid search." };

/** What Soren was asked for `GET {path}`. */
async function sorenAskedFor(path: string) {
  const { soren, received } = recordingSoren(() => json(sorenSearch()));
  await get(apiOnSoren(soren), path);
  return asked(received);
}

describe("GET /v0/search: what Soren is asked", () => {
  it("asks for the first page of 10 of everything, with only the words, when no Filter is set", async () => {
    expect(await sorenAskedFor(searchPath({ q: "grace" }))).toStrictEqual([
      {
        path: "/api/search",
        query: { q: "grace", source: "all", limit: "10", offset: "0" },
      },
    ]);
  });

  it("sends the words trimmed", async () => {
    expect(
      await sorenAskedFor(searchPath({ q: "  free grace " })),
    ).toMatchObject([{ query: { q: "free grace" } }]);
  });

  it.each([
    ["writings", "ccel"],
    ["bible", "bible"],
  ])("searches the source of type %s, %s", async (type, source) => {
    expect(await sorenAskedFor(searchPath({ q: "grace", type }))).toMatchObject(
      [{ query: { source } }],
    );
  });

  it("starts at the offset the cursor holds", async () => {
    expect(
      await sorenAskedFor(searchPath({ q: "grace", cursor: "10" })),
    ).toMatchObject([{ query: { offset: "10" } }]);
  });

  it("passes the author, era and tradition on when they are set", async () => {
    const path = searchPath({
      q: "grace",
      type: "writings",
      author: "augustine",
      era: "300-600",
      tradition: "anglican",
      cursor: "20",
    });

    expect(await sorenAskedFor(path)).toStrictEqual([
      {
        path: "/api/search",
        query: {
          q: "grace",
          source: "ccel",
          limit: "10",
          offset: "20",
          author: "augustine",
          era: "300-600",
          tradition: "anglican",
        },
      },
    ]);
  });

  it("leaves out a Filter that is empty", async () => {
    const path = searchPath({
      q: "grace",
      type: "",
      author: "",
      era: "",
      tradition: "",
    });

    expect(await sorenAskedFor(path)).toStrictEqual([
      {
        path: "/api/search",
        query: { q: "grace", source: "all", limit: "10", offset: "0" },
      },
    ]);
  });
});

describe("GET /v0/search: what it refuses", () => {
  it("answers 401 without a token, and never reaches Soren", async () => {
    const response = await get(
      apiOnSoren(sorenNeverCalled()),
      searchPath({ q: "grace" }),
      { token: undefined },
    );

    expect(response.status).toBe(unauthorized);
    expect(await response.json()).toStrictEqual({
      error: "Sign in to use the API.",
    });
  });

  it.each<[string, Record<string, string>]>([
    ["no words", {}],
    ["empty words", { q: "" }],
    ["blank words", { q: "   " }],
    ["a type that is not writings or bible", { q: "grace", type: "verses" }],
    ["a cursor that is not digits", { q: "grace", cursor: "x" }],
    ["a negative cursor", { q: "grace", cursor: "-10" }],
    ["a cursor of 7 digits", { q: "grace", cursor: tooLongCursor }],
    ["an empty cursor", { q: "grace", cursor: "" }],
  ])("answers 400 to %s, and never reaches Soren", async (_case, query) => {
    const response = await get(
      apiOnSoren(sorenNeverCalled()),
      searchPath(query),
    );

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual(invalidSearch);
  });

  it("answers 400 when Soren refuses the search with 422", async () => {
    const { soren } = recordingSoren(() =>
      json({ detail: "unknown era: 1-2" }, unprocessable),
    );

    const response = await get(
      apiOnSoren(soren),
      searchPath({ q: "grace", era: "1-2" }),
    );

    expect(response.status).toBe(badRequest);
    expect(await response.json()).toStrictEqual(invalidSearch);
  });
});

describe("GET /v0/search: the client's signal", () => {
  it("cancels its request to Soren when the client goes away", async () => {
    const client = new AbortController();
    const signals: AbortSignal[] = [];
    const api = apiOnSoren((request) => {
      signals.push(request.signal);
      client.abort();
      return new Promise<Response>(() => {
        // Never settles.
      });
    });

    const response = await get(api, searchPath({ q: "grace" }), {
      signal: client.signal,
    });

    expect(signals.map((signal) => signal.aborted)).toStrictEqual([true]);
    expect(response.status).toBe(badGateway);
  });
});
