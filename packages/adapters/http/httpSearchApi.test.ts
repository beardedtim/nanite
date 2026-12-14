import { err, ok } from "@nanite/lib";
import type { PassageRef, SearchRequest } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createHttpSearchApi } from "./httpSearchApi";

// What the API never sends, and aborts before anything is sent, so only a
// stand-in `fetch` can show them. The contract test runs the adapter on the API.

const grace: SearchRequest = {
  query: "grace",
  collections: [{ collectionId: "ccel", filters: {} }],
};

const ref: PassageRef = { collectionId: "ccel", id: "4242" };

const passage = {
  ref,
  title: "Chapter 1",
  summary: "Great art thou",
  details: [{ label: "By", value: "Augustine of Hippo" }],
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

/** The Search adapter on a `fetch` that records each request's method, URL and body, and answers `body`. */
function searchRecording(body: unknown) {
  const sent: { method: string; url: string; body: unknown }[] = [];
  const search = createHttpSearchApi({
    baseUrl: "http://api.test",
    accessToken: () => Promise.resolve(knownToken),
    fetch: async (input, init) => {
      const request = new Request(input, init);
      const text = await request.text();
      sent.push({
        method: request.method,
        url: request.url,
        body: text === "" ? undefined : JSON.parse(text),
      });
      return Response.json(body);
    },
  });
  return { search, sent };
}

const emptyPage = { passages: [], total: 0, next: null, options: {} };

describe("httpSearchApi", () => {
  it("sends each Collection with its Filters, each value with its kind", async () => {
    const { search, sent } = searchRecording(emptyPage);
    const request: SearchRequest = {
      query: "grace",
      collections: [
        {
          collectionId: "ccel",
          filters: {
            author: { kind: "choice", value: "augustine" },
            year: { kind: "range", from: 354, to: null },
            work: { kind: "text", value: "Confessions" },
          },
        },
        { collectionId: "bible", filters: {} },
      ],
      cursor: "page-2",
    };

    await expect(search.search(request, never())).resolves.toStrictEqual(
      ok(emptyPage),
    );
    expect(sent).toStrictEqual([
      { method: "POST", url: "http://api.test/v0/search", body: request },
    ]);
  });

  it("accepts options for a Filter it does not know, and a Collection with none", async () => {
    const page = {
      ...emptyPage,
      options: {
        ccel: {
          century: [{ value: "4", label: "Fourth", count: 3 }],
          tradition: [
            { value: "anglican", label: "Anglican", count: 1, parent: "p" },
          ],
        },
      },
    };

    await expect(
      searchAnswering(JSON.stringify(page)).search(grace, never()),
    ).resolves.toStrictEqual(ok(page));
  });

  it("asks for a Passage by its Collection and ID, each escaped", async () => {
    const { search, sent } = searchRecording({ passage });

    await expect(
      search.passage({ collectionId: "a b", id: "x/y" }, never()),
    ).resolves.toStrictEqual(ok(passage));
    expect(sent).toStrictEqual([
      {
        method: "GET",
        url: "http://api.test/v0/collections/a%20b/passages/x%2Fy",
        body: undefined,
      },
    ]);
  });

  it.each<PassageRef>([
    { collectionId: "ccel", id: "." },
    { collectionId: "ccel", id: ".." },
    { collectionId: "..", id: "4242" },
  ])("answers undefined, and sends nothing, for %j", async (dotted) => {
    const { search, sent } = searchRecording({ passage });

    await expect(search.passage(dotted, never())).resolves.toStrictEqual(
      ok(undefined),
    );
    expect(sent).toStrictEqual([]);
  });

  it("answers unavailable for a body that is not JSON", async () => {
    await expect(
      searchAnswering("<html>").search(grace, never()),
    ).resolves.toStrictEqual(
      unavailable(
        "POST /v0/search sent what this app cannot read: the body is not JSON.",
      ),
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
      searchAnswering(failingBody).passage(ref, never()),
    ).resolves.toStrictEqual(
      unavailable(
        "GET /v0/collections/ccel/passages/4242 could not be read: TypeError: Failed to fetch",
      ),
    );
  });

  it("answers unavailable for a page that fails the schema", async () => {
    const body = JSON.stringify({ passages: [], total: 0, next: null });

    await expect(
      searchAnswering(body).search(grace, never()),
    ).resolves.toStrictEqual(
      unavailable(
        "POST /v0/search sent what this app cannot read:\n" +
          "✖ Invalid input: expected record, received undefined\n  → at options",
      ),
    );
  });

  it("answers unavailable for a Passage that fails the schema", async () => {
    const body = JSON.stringify({
      passage: { ...passage, ref: { collectionId: "ccel", id: 4242 } },
    });

    await expect(
      searchAnswering(body).passage(ref, never()),
    ).resolves.toStrictEqual(
      unavailable(
        "GET /v0/collections/ccel/passages/4242 sent what this app cannot read:\n" +
          "✖ Invalid input: expected string, received number\n  → at passage.ref.id",
      ),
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
    ).resolves.toStrictEqual(unavailable("POST /v0/search was aborted."));
    await expect(
      search.passage(ref, AbortSignal.abort()),
    ).resolves.toStrictEqual(
      unavailable("GET /v0/collections/ccel/passages/4242 was aborted."),
    );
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
    ).resolves.toStrictEqual(unavailable("POST /v0/search was aborted."));
    expect(sent).toBe(0);
  });
});
