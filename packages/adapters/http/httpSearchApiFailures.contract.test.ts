import { err } from "@nanite/lib";
import type { PassageRef, SearchRequest } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { createHttpSearchApi } from "./httpSearchApi";
import {
  type Asked,
  fakeSoren,
  knownToken,
  searchOnTheApi,
  tokenSource,
} from "./test/searchContract";
import { confessions, passageIds } from "./test/sorenAnswers";

// The Search adapter's failures that need no particular answer from Soren.
// `httpSearchApi.contract.test.ts` checks that it uses every route it owns, so
// this file records the routes it uses in a set nothing reads.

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

describe("httpSearchApi on the API, when it fails", () => {
  it("answers unavailable when the API refuses the token", async () => {
    const search = await searchOnTheApi(used, { token: "someone-elses-token" });

    await expect(search.search(grace, never())).resolves.toStrictEqual(
      unavailable("POST /v0/search failed with 401: Sign in to use the API."),
    );
  });

  it("answers unavailable, and sends nothing, when there is no access token", async () => {
    const sent: Asked[] = [];
    const search = await searchOnTheApi(used, { token: undefined, sent });

    await expect(search.search(grace, never())).resolves.toStrictEqual(
      unavailable("POST /v0/search was not sent: there is no access token."),
    );
    await expect(
      search.passage(confessionsRef, never()),
    ).resolves.toStrictEqual(
      unavailable(`GET ${passagePath} was not sent: there is no access token.`),
    );
    expect(sent).toStrictEqual([]);
  });

  it("answers unavailable when the signal aborts while the API waits", async () => {
    let reached: () => void = () => undefined;
    const reachedSoren = new Promise<void>((resolve) => {
      reached = resolve;
    });
    // A Soren whose search never answers: only the abort ends the request.
    const { soren } = fakeSoren({
      search: () => {
        reached();
        return new Promise<Response>(() => {
          // Never settles.
        });
      },
    });
    const search = await searchOnTheApi(used, { soren });
    const controller = new AbortController();

    const searching = search.search(grace, controller.signal);
    await reachedSoren;
    controller.abort();

    await expect(searching).resolves.toStrictEqual(
      unavailable("POST /v0/search was aborted."),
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
      unavailable("POST /v0/search could not be sent: TypeError: fetch failed"),
    );
    await expect(
      search.passage(confessionsRef, never()),
    ).resolves.toStrictEqual(
      unavailable(
        `GET ${passagePath} could not be sent: TypeError: fetch failed`,
      ),
    );
  });
});
