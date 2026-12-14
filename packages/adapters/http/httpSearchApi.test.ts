import { err } from "@nanite/lib";
import type { SearchFilters } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createHttpSearchApi } from "./httpSearchApi";

// What the API never sends, and aborts before anything is sent, so only a
// stand-in `fetch` can show them. The contract test runs the adapter on the API.

// Adapters import only types from the use-cases, so not `noFilters`.
const noFilters: SearchFilters = {
  type: null,
  author: null,
  era: null,
  tradition: null,
};

const grace = { query: "grace", filters: noFilters };

const passage = {
  id: "4242",
  title: "Chapter 1",
  author: "Augustine of Hippo",
  work: "Confessions",
  era: null,
  traditions: [],
  summary: "Great art thou",
  text: "Great art thou, O Lord",
  source: "Confessions",
};

const knownToken = "a-token";

function unavailable(detail: string) {
  return err({ kind: "unavailable", detail });
}

function never(): AbortSignal {
  return new AbortController().signal;
}

/** The Search adapter on a `fetch` that answers 200 with `body`. */
function searchAnswering(body: BodyInit) {
  return createHttpSearchApi({
    baseUrl: "http://api.test",
    accessToken: () => Promise.resolve(knownToken),
    fetch: () => Promise.resolve(new Response(body, { status: 200 })),
  });
}

describe("httpSearchApi", () => {
  it("answers unavailable for a body that is not JSON", async () => {
    await expect(
      searchAnswering("<html>").search(grace, never()),
    ).resolves.toStrictEqual(
      err({
        kind: "unavailable",
        detail:
          "GET /v0/search sent what this app cannot read: the body is not JSON.",
      }),
    );
  });

  it("answers unavailable for a body that fails while it is read", async () => {
    // Chromium reports any body that errors as "Failed to fetch".
    const failingBody = new ReadableStream({
      start(controller) {
        controller.error(new TypeError("network error"));
      },
    });

    await expect(
      searchAnswering(failingBody).passage("4242", never()),
    ).resolves.toStrictEqual(
      err({
        kind: "unavailable",
        detail:
          "GET /v0/passages/4242 could not be read: TypeError: Failed to fetch",
      }),
    );
  });

  it("answers unavailable for a page that fails the schema", async () => {
    const body = JSON.stringify({ passages: [], total: 0, next: null });

    await expect(
      searchAnswering(body).search(grace, never()),
    ).resolves.toStrictEqual(
      err({
        kind: "unavailable",
        detail:
          "GET /v0/search sent what this app cannot read:\n" +
          "✖ Invalid input: expected object, received undefined\n  → at facets",
      }),
    );
  });

  it("answers unavailable for a Passage that fails the schema", async () => {
    const body = JSON.stringify({ passage: { ...passage, id: 4242 } });

    await expect(
      searchAnswering(body).passage("4242", never()),
    ).resolves.toStrictEqual(
      err({
        kind: "unavailable",
        detail:
          "GET /v0/passages/4242 sent what this app cannot read:\n" +
          "✖ Invalid input: expected string, received number\n  → at passage.id",
      }),
    );
  });

  it("sends nothing, and asks for no token, when the signal has already aborted", async () => {
    const sent: string[] = [];
    let tokensAskedFor = 0;
    const search = createHttpSearchApi({
      baseUrl: "http://api.test",
      accessToken: () => {
        tokensAskedFor += 1;
        return Promise.resolve(knownToken);
      },
      fetch: (input, init) => {
        sent.push(new Request(input, init).url);
        return Promise.reject(new Error("This test sends nothing."));
      },
    });

    await expect(
      search.search(grace, AbortSignal.abort()),
    ).resolves.toStrictEqual(unavailable("GET /v0/search was aborted."));
    await expect(
      search.passage("4242", AbortSignal.abort()),
    ).resolves.toStrictEqual(unavailable("GET /v0/passages/4242 was aborted."));
    expect(sent).toStrictEqual([]);
    expect(tokensAskedFor).toBe(0);
  });
  it("sends nothing when the signal aborts while the token is fetched", async () => {
    const controller = new AbortController();
    let sent = 0;
    const search = createHttpSearchApi({
      baseUrl: "http://api.test",
      accessToken: () => {
        controller.abort();
        return Promise.resolve(knownToken);
      },
      fetch: () => {
        sent += 1;
        return Promise.reject(new Error("This test sends nothing."));
      },
    });

    await expect(
      search.search(grace, controller.signal),
    ).resolves.toStrictEqual(unavailable("GET /v0/search was aborted."));
    expect(sent).toBe(0);
  });
});
