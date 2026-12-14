import { err, ok } from "@nanite/lib";
import type { PassageRef, SearchRequest } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { routesOwnedBy } from "./test/routeOwners";
import {
  type Asked,
  fakeSoren,
  ignore,
  searchesOf,
  searchOnTheApi,
} from "./test/searchContract";
import {
  confessions,
  eraLabel,
  json,
  nextCursor,
  passageIds,
  passageText,
  searchOptions,
  sorenHit,
  sorenPassage,
  sorenSearch,
  traditionLabels,
} from "./test/sorenAnswers";

const notFound = 404;
const serviceUnavailable = 503;

const used = new Set<string>();

const grace: SearchRequest = {
  query: "grace",
  collections: [{ collectionId: "ccel", filters: {} }],
};

const confessionsRef: PassageRef = confessions.ref;
const passagePath = `/v0/collections/ccel/passages/${passageIds.confessions}`;

function never(): AbortSignal {
  return new AbortController().signal;
}

function unavailable(detail: string) {
  return err({ kind: "unavailable", detail });
}

describe("httpSearchApi on the API", () => {
  it("searches one Collection with no Filter set, and reads the page", async () => {
    const sent: Asked[] = [];
    const { soren, asked } = fakeSoren({
      search: () =>
        json(sorenSearch([sorenHit()], { total: 21, [nextCursor]: "page-2" })),
    });
    const search = await searchOnTheApi(used, { soren, sent });

    await expect(search.search(grace, never())).resolves.toStrictEqual(
      ok({
        passages: [confessions],
        total: 21,
        next: "page-2",
        options: searchOptions,
      }),
    );
    expect(sent).toStrictEqual([
      { method: "POST", path: "/v0/search", body: grace },
    ]);
    expect(searchesOf(asked)).toStrictEqual([
      {
        method: "POST",
        path: "/api/search",
        body: {
          q: "grace",
          sources: [{ source: "ccel", filters: {} }],
          limit: 10,
        },
      },
    ]);
  });

  it("searches several Collections, each with its Filters, and passes the cursor on", async () => {
    const { soren, asked } = fakeSoren({
      search: () =>
        json(
          sorenSearch([
            sorenHit({
              id: passageIds.verse,
              source: "bible",
              [eraLabel]: null,
              [traditionLabels]: [],
            }),
          ]),
        ),
    });
    const search = await searchOnTheApi(used, { soren });
    const request: SearchRequest = {
      query: "grace & peace",
      collections: [
        {
          collectionId: "ccel",
          filters: {
            author: { kind: "choice", value: "augustine" },
            tradition: { kind: "choice", value: "anglican" },
          },
        },
        {
          collectionId: "bible",
          filters: { translation: { kind: "choice", value: "NIV" } },
        },
      ],
      cursor: "page-2",
    };

    await expect(search.search(request, never())).resolves.toStrictEqual(
      ok({
        passages: [
          {
            ...confessions,
            ref: { collectionId: "bible", id: passageIds.verse },
            details: confessions.details.filter(
              ({ label }) => label === "By" || label === "Work",
            ),
          },
        ],
        total: 1,
        next: null,
        options: searchOptions,
      }),
    );
    expect(searchesOf(asked).map(({ body }) => body)).toStrictEqual([
      {
        q: "grace & peace",
        sources: [
          {
            source: "ccel",
            filters: { author: "augustine", tradition: "anglican" },
          },
          { source: "bible", filters: { translation: "NIV" } },
        ],
        limit: 10,
        cursor: "page-2",
      },
    ]);
  });

  it("answers rejected, with the API's error, when the API refuses the search", async () => {
    const search = await searchOnTheApi(used);

    await expect(
      search.search({ ...grace, query: "   " }, never()),
    ).resolves.toStrictEqual(
      err({ kind: "rejected", reason: "This is not a valid search." }),
    );
    await expect(
      search.search({ ...grace, cursor: "not a cursor" }, never()),
    ).resolves.toStrictEqual(
      err({
        kind: "rejected",
        reason: "This search's cursor is not one the API made.",
      }),
    );
    await expect(
      search.search(
        { ...grace, collections: [{ collectionId: "talmud", filters: {} }] },
        never(),
      ),
    ).resolves.toStrictEqual(
      err({
        kind: "rejected",
        reason: "This search names a Collection there is none of.",
      }),
    );
  });

  it("answers unavailable when Search is unavailable behind the API", async () => {
    const { soren } = fakeSoren({
      search: () => json({ detail: "down" }, serviceUnavailable),
      passage: () => json({ detail: "down" }, serviceUnavailable),
    });
    // The API logs why Search is unavailable, on purpose.
    const search = await searchOnTheApi(used, { soren, log: ignore });

    await expect(search.search(grace, never())).resolves.toStrictEqual(
      unavailable("POST /v0/search failed with 502: Search is unavailable."),
    );
    await expect(
      search.passage(confessionsRef, never()),
    ).resolves.toStrictEqual(
      unavailable(`GET ${passagePath} failed with 502: Search is unavailable.`),
    );
  });

  it("opens a Passage in full", async () => {
    const { soren, asked } = fakeSoren({
      passage: () => json(sorenPassage()),
    });
    const search = await searchOnTheApi(used, { soren });

    await expect(
      search.passage(confessionsRef, never()),
    ).resolves.toStrictEqual(
      ok({
        ...confessions,
        summary: passageText,
        text: passageText,
        source: "Confessions › Book I › Chapter 1",
      }),
    );
    expect(searchesOf(asked)).toStrictEqual([
      {
        method: "GET",
        path: `/api/passages/${passageIds.confessions}`,
        body: undefined,
      },
    ]);
  });

  it("answers undefined for an ID with no Passage", async () => {
    const { soren } = fakeSoren({
      passage: () => json({ detail: "Not found" }, notFound),
    });
    const search = await searchOnTheApi(used, { soren });

    await expect(
      search.passage({ collectionId: "ccel", id: passageIds.missing }, never()),
    ).resolves.toStrictEqual(ok(undefined));
  });

  it("escapes the reference, so it names one Passage and no other route", async () => {
    const sent: Asked[] = [];
    const search = await searchOnTheApi(used, { sent });

    await expect(
      search.passage({ collectionId: "ccel", id: "../search" }, never()),
    ).resolves.toStrictEqual(ok(undefined));
    expect(sent.map(({ path }) => path)).toStrictEqual([
      "/v0/collections/ccel/passages/..%2Fsearch",
    ]);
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
