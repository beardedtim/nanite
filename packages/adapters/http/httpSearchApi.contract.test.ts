import { err, ok } from "@nanite/lib";
import type { SearchFilters, SearchRequest } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createHttpSearchApi } from "./httpSearchApi";
import { routesOwnedBy } from "./test/routeOwners";
import {
  type Asked,
  confessions,
  eraLabel,
  facets,
  fakeSoren,
  ignore,
  json,
  knownToken,
  nextOffset,
  passageIds,
  passageText,
  searchOnTheApi,
  sorenHit,
  sorenPassage,
  sorenSearch,
  tokenSource,
  traditionLabels,
} from "./test/searchContract";

const notFound = 404;
const serviceUnavailable = 503;

const used = new Set<string>();

// Adapters import only types from the use-cases, so not `noFilters`.
const noFilters: SearchFilters = {
  type: null,
  author: null,
  era: null,
  tradition: null,
};

const grace: SearchRequest = { query: "grace", filters: noFilters };

function never(): AbortSignal {
  return new AbortController().signal;
}

function unavailable(detail: string) {
  return err({ kind: "unavailable", detail });
}

describe("httpSearchApi on the API", () => {
  it("searches with no Filter set, and reads the page", async () => {
    const sent: Asked[] = [];
    const { soren, asked } = fakeSoren(() =>
      json(sorenSearch([sorenHit()], { total: 21, [nextOffset]: 10 })),
    );
    const search = await searchOnTheApi(used, { soren, sent });

    await expect(search.search(grace, never())).resolves.toStrictEqual(
      ok({ passages: [confessions], total: 21, next: "10", facets }),
    );
    expect(sent).toStrictEqual([{ path: "/v0/search", query: { q: "grace" } }]);
    expect(asked).toStrictEqual([
      {
        path: "/api/search",
        query: { q: "grace", source: "all", limit: "10", offset: "0" },
      },
    ]);
  });

  it("sends only the Filters that are set, by value, and the cursor", async () => {
    const sent: Asked[] = [];
    const { soren, asked } = fakeSoren(() =>
      json(
        sorenSearch(
          [
            sorenHit({
              id: passageIds.verse,
              [eraLabel]: null,
              [traditionLabels]: [],
            }),
          ],
          { total: 11 },
        ),
      ),
    );
    const search = await searchOnTheApi(used, { soren, sent });
    const filters = {
      type: "writings",
      author: "augustine",
      era: null,
      tradition: "anglican",
    };

    await expect(
      search.search({ query: "grace & peace", filters, cursor: "10" }, never()),
    ).resolves.toStrictEqual(
      ok({
        passages: [
          { ...confessions, id: passageIds.verse, era: null, traditions: [] },
        ],
        total: 11,
        next: null,
        facets,
      }),
    );
    expect(sent).toStrictEqual([
      {
        path: "/v0/search",
        query: {
          q: "grace & peace",
          type: "writings",
          author: "augustine",
          tradition: "anglican",
          cursor: "10",
        },
      },
    ]);
    expect(asked.map(({ query }) => query)).toStrictEqual([
      {
        q: "grace & peace",
        source: "ccel",
        limit: "10",
        offset: "10",
        author: "augustine",
        tradition: "anglican",
      },
    ]);
  });

  it("answers rejected, with the API's error, when the API refuses the search", async () => {
    const search = await searchOnTheApi(used);

    await expect(
      search.search({ query: "   ", filters: noFilters }, never()),
    ).resolves.toStrictEqual(
      err({ kind: "rejected", reason: "This is not a valid search." }),
    );
    await expect(
      search.search({ ...grace, cursor: "not-a-cursor" }, never()),
    ).resolves.toStrictEqual(
      err({ kind: "rejected", reason: "This is not a valid search." }),
    );
  });

  it("answers unavailable when Search is unavailable behind the API", async () => {
    const { soren } = fakeSoren(() =>
      json({ detail: "down" }, serviceUnavailable),
    );
    // The API logs why Search is unavailable, on purpose.
    const search = await searchOnTheApi(used, { soren, log: ignore });

    await expect(search.search(grace, never())).resolves.toStrictEqual(
      unavailable("GET /v0/search failed with 502: Search is unavailable."),
    );
    await expect(
      search.passage(confessions.id, never()),
    ).resolves.toStrictEqual(
      unavailable(
        `GET /v0/passages/${confessions.id} failed with 502: Search is unavailable.`,
      ),
    );
  });

  it("answers unavailable when the API refuses the token", async () => {
    const search = await searchOnTheApi(used, { token: "someone-elses-token" });

    await expect(search.search(grace, never())).resolves.toStrictEqual(
      unavailable("GET /v0/search failed with 401: Sign in to use the API."),
    );
  });

  it("answers unavailable, and sends nothing, when there is no access token", async () => {
    const sent: Asked[] = [];
    const search = await searchOnTheApi(used, { token: undefined, sent });

    await expect(search.search(grace, never())).resolves.toStrictEqual(
      unavailable("GET /v0/search was not sent: there is no access token."),
    );
    await expect(
      search.passage(confessions.id, never()),
    ).resolves.toStrictEqual(
      unavailable(
        `GET /v0/passages/${confessions.id} was not sent: there is no access token.`,
      ),
    );
    expect(sent).toStrictEqual([]);
  });

  it("opens a Passage in full", async () => {
    const { soren, asked } = fakeSoren(() => json(sorenPassage()));
    const search = await searchOnTheApi(used, { soren });

    await expect(
      search.passage(confessions.id, never()),
    ).resolves.toStrictEqual(
      ok({
        ...confessions,
        summary: passageText,
        text: passageText,
        source: "Confessions › Book I › Chapter 1",
      }),
    );
    expect(asked).toStrictEqual([
      { path: `/api/passages/${confessions.id}`, query: {} },
    ]);
  });

  it("answers undefined for an ID with no Passage", async () => {
    const { soren } = fakeSoren(() => json({ detail: "Not found" }, notFound));
    const search = await searchOnTheApi(used, { soren });

    await expect(
      search.passage(passageIds.missing, never()),
    ).resolves.toStrictEqual(ok(undefined));
  });

  it("escapes the ID, so it names one Passage and no other route", async () => {
    const sent: Asked[] = [];
    const search = await searchOnTheApi(used, { sent });

    await expect(search.passage("../search", never())).resolves.toStrictEqual(
      ok(undefined),
    );
    expect(sent).toStrictEqual([
      { path: "/v0/passages/..%2Fsearch", query: {} },
    ]);
  });

  it("answers undefined, and sends nothing, for the IDs . and ..", async () => {
    const sent: Asked[] = [];
    const search = await searchOnTheApi(used, { sent });

    await expect(search.passage(".", never())).resolves.toStrictEqual(
      ok(undefined),
    );
    await expect(search.passage("..", never())).resolves.toStrictEqual(
      ok(undefined),
    );
    expect(sent).toStrictEqual([]);
  });

  it("answers unavailable when the signal aborts while the API waits", async () => {
    let reached: () => void = () => undefined;
    const reachedSoren = new Promise<void>((resolve) => {
      reached = resolve;
    });
    // A Soren that never answers: only the abort ends the request.
    const { soren } = fakeSoren(() => {
      reached();
      return new Promise<Response>(() => {
        // Never settles.
      });
    });
    const search = await searchOnTheApi(used, { soren });
    const controller = new AbortController();

    const searching = search.search(grace, controller.signal);
    await reachedSoren;
    controller.abort();

    await expect(searching).resolves.toStrictEqual(
      unavailable("GET /v0/search was aborted."),
    );
  });
});

describe("httpSearchApi with no API", () => {
  it("answers unavailable when the API cannot be reached", async () => {
    const search = createHttpSearchApi({
      // Nothing listens on port 1.
      baseUrl: "http://127.0.0.1:1",
      accessToken: tokenSource(knownToken),
    });

    await expect(search.search(grace, never())).resolves.toStrictEqual(
      unavailable("GET /v0/search could not be sent: TypeError: fetch failed"),
    );
    await expect(
      search.passage(confessions.id, never()),
    ).resolves.toStrictEqual(
      unavailable(
        `GET /v0/passages/${confessions.id} could not be sent: TypeError: fetch failed`,
      ),
    );
  });
});

// Must stay the last test in the file: tests in one file run in the order they
// are defined, and this one reads what every test before it used. Run alone
// (`-t`) or after a failure above, it reports routes as unused that are not.
describe("httpSearchApi and the API", () => {
  it("uses every route it owns", () => {
    expect(
      routesOwnedBy("search").filter((route) => !used.has(route)),
    ).toStrictEqual([]);
  });
});
