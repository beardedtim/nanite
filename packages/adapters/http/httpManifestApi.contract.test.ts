import { err, ok } from "@nanite/lib";
import { createApi, type Log, type VerifyToken } from "@nanite/service-api";
import { describe, expect, it } from "vitest";
import type { AccessTokenSource } from "../shared/accessToken";
import { createHttpManifestApi } from "./httpManifestApi";
import {
  assistantNeverCalled,
  failingOnLog,
  offered,
  recording,
} from "./test/contract";
import { freshDatabase } from "./test/database";
import { routesOwnedBy } from "./test/routeOwners";
import { fakeSoren } from "./test/searchContract";
import { collections } from "./test/sorenAnswers";

/** The one token the API accepts here, and the User it belongs to. */
const knownToken = "alice-access-token";
const alice = { id: "user-1", name: "alice" };

// The API accepts only the known token, so a request that reaches it signed
// in carried exactly `Authorization: Bearer <knownToken>`.
const acceptTheKnownToken: VerifyToken = (token) =>
  Promise.resolve(token === knownToken ? alice : undefined);

const used = new Set<string>();

function tokenSource(token: string | undefined): AccessTokenSource {
  return () => Promise.resolve(token);
}

/** The Manifest adapter on the real API, in-process, recording its routes. */
async function manifestOnTheApi(
  options: {
    readonly baseUrl?: string;
    readonly token?: string | undefined;
    readonly verifyToken?: VerifyToken;
    readonly log?: Log;
    readonly sent?: string[];
  } = {},
) {
  const send = recording(
    createApi({
      pool: await freshDatabase(),
      log: options.log ?? failingOnLog(),
      verifyToken: options.verifyToken ?? acceptTheKnownToken,
      assistant: assistantNeverCalled(),
      soren: fakeSoren().soren,
    }),
    offered,
    used,
  );
  return createHttpManifestApi({
    baseUrl: options.baseUrl ?? "http://api.test",
    accessToken: tokenSource("token" in options ? options.token : knownToken),
    fetch: (input, init) => {
      options.sent?.push(new Request(input, init).url);
      return send(input, init);
    },
  });
}

/** The Manifest adapter on a `fetch` that answers 200 with `body`. */
function manifestAnswering(body: string) {
  return createHttpManifestApi({
    baseUrl: "http://api.test",
    accessToken: tokenSource(knownToken),
    fetch: () => Promise.resolve(new Response(body, { status: 200 })),
  });
}

describe("httpManifestApi on the API", () => {
  it("loads the signed-in User's Manifest, sending the access token as a Bearer token", async () => {
    const manifest = await manifestOnTheApi();

    await expect(manifest.load()).resolves.toStrictEqual(
      ok({
        user: alice,
        sections: ["notes", "assistant", "search"],
        collections,
      }),
    );
  });

  it("reaches /v0/manifest from a baseUrl with trailing slashes", async () => {
    const sent: string[] = [];
    const manifest = await manifestOnTheApi({
      baseUrl: "http://api.test//",
      sent,
    });

    await expect(manifest.load()).resolves.toStrictEqual(
      ok({
        user: alice,
        sections: ["notes", "assistant", "search"],
        collections,
      }),
    );
    expect(sent).toStrictEqual(["http://api.test/v0/manifest"]);
  });

  it("answers unauthorized, and sends no request, when there is no access token", async () => {
    const sent: string[] = [];
    const manifest = await manifestOnTheApi({ token: undefined, sent });

    await expect(manifest.load()).resolves.toStrictEqual(
      err({
        kind: "unauthorized",
        detail: "GET /v0/manifest was not sent: there is no access token.",
      }),
    );
    expect(sent).toStrictEqual([]);
  });

  it("answers unauthorized when the API refuses the token", async () => {
    const manifest = await manifestOnTheApi({ token: "someone-elses-token" });

    await expect(manifest.load()).resolves.toStrictEqual(
      err({
        kind: "unauthorized",
        detail: "GET /v0/manifest failed with 401: Sign in to use the API.",
      }),
    );
  });

  it("reports the status and the API's error as unavailable when the API fails", async () => {
    const logged: string[] = [];
    const manifest = await manifestOnTheApi({
      // The API cannot check tokens at all, so it answers 500.
      verifyToken: () => Promise.reject(new Error("the key set timed out")),
      log: (message) => logged.push(message),
    });

    await expect(manifest.load()).resolves.toStrictEqual(
      err({
        kind: "unavailable",
        detail: "GET /v0/manifest failed with 500: Something went wrong.",
      }),
    );
    expect(logged).toStrictEqual(["Request failed"]);
  });
});

// What the API never sends, so only a stand-in `fetch` can reach it.
describe("httpManifestApi", () => {
  it("reports a request that cannot be sent as unavailable", async () => {
    const manifest = createHttpManifestApi({
      baseUrl: "http://api.test",
      accessToken: tokenSource(knownToken),
      fetch: () => Promise.reject(new TypeError("fetch failed")),
    });

    await expect(manifest.load()).resolves.toStrictEqual(
      err({
        kind: "unavailable",
        detail: "GET /v0/manifest could not be sent: TypeError: fetch failed",
      }),
    );
  });

  it("reports a body that fails while it is read as unavailable", async () => {
    const failingBody = new ReadableStream({
      start(controller) {
        controller.error(new TypeError("network error"));
      },
    });
    const manifest = createHttpManifestApi({
      baseUrl: "http://api.test",
      accessToken: tokenSource(knownToken),
      fetch: () => Promise.resolve(new Response(failingBody, { status: 200 })),
    });

    await expect(manifest.load()).resolves.toStrictEqual(
      err({
        kind: "unavailable",
        detail: "GET /v0/manifest could not be read: TypeError: network error",
      }),
    );
  });

  it("reports a body that is not JSON as unreadable", async () => {
    await expect(manifestAnswering("<html>").load()).resolves.toStrictEqual(
      err({
        kind: "unreadable",
        detail:
          "GET /v0/manifest sent what this app cannot read as a Manifest: the body is not JSON.",
      }),
    );
  });

  it("reports a body that fails the schema as unreadable", async () => {
    const body = JSON.stringify({
      user: { id: "user-1", name: "" },
      sections: [{ id: "notes" }],
      collections: [],
    });

    await expect(manifestAnswering(body).load()).resolves.toStrictEqual(
      err({
        kind: "unreadable",
        detail:
          "GET /v0/manifest sent what this app cannot read as a Manifest:\n" +
          "✖ Too small: expected string to have >=1 characters\n  → at user.name",
      }),
    );
  });

  it("drops Section IDs this app does not know, and fields it does not read", async () => {
    const body = JSON.stringify({
      user: { id: "user-1", name: "alice", email: "alice@example.test" },
      sections: [
        { id: "calendar" },
        { id: "assistant", badge: 3 },
        { id: "notes" },
      ],
      collections: [],
      theme: "dark",
    });

    await expect(manifestAnswering(body).load()).resolves.toStrictEqual(
      ok({ user: alice, sections: ["assistant", "notes"], collections: [] }),
    );
  });

  it("keeps a Section listed twice once, in its first place", async () => {
    const body = JSON.stringify({
      user: alice,
      sections: [{ id: "assistant" }, { id: "notes" }, { id: "assistant" }],
      collections: [],
    });

    await expect(manifestAnswering(body).load()).resolves.toStrictEqual(
      ok({ user: alice, sections: ["assistant", "notes"], collections: [] }),
    );
  });
});

// Must stay the last test in the file: tests in one file run in the order they
// are defined, and this one reads what every test before it used. Run alone
// (`-t`) or after a failure above, it reports routes as unused that are not.
describe("httpManifestApi and the API", () => {
  it("uses every route it owns", () => {
    expect(
      routesOwnedBy("manifest").filter((route) => !used.has(route)),
    ).toStrictEqual([]);
  });
});
