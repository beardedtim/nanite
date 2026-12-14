import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createRemoteJWKSet } from "jose";
import { Pool } from "pg";
import { describe, expect, it, onTestFinished } from "vitest";
import { createApi } from "../src/api";
import type { VerifyToken } from "../src/auth/verifyToken";
import { assistantNeverCalled } from "./assistant";
import { collections } from "./collections";
import type { Logged } from "./notes";
import { fakeSoren } from "./soren";
import {
  anHour,
  secondsFromNow,
  signToken,
  untrusted,
  userId,
  verifier,
} from "./tokens";

const ok = 200;
const unauthorized = 401;
const notFound = 404;
const failed = 500;
const unavailable = 503;

const signIn = { error: "Sign in to use the API." };

// The claim the user's name is read from, named outside the object literals
// because it is not camelCase.
const username = "preferred_username";

// No route under /v0 reaches the database, and a `pg` pool connects on its
// first query, so this pool never opens a connection.
const neverUsed = new Pool({
  connectionString: "postgres://nobody@localhost:1/nowhere",
});

function apiWith(verifyToken: VerifyToken = verifier()) {
  const logged: Logged[] = [];
  const api = createApi({
    pool: neverUsed,
    log: (message, cause) => {
      logged.push({ message, cause });
    },
    verifyToken,
    assistant: assistantNeverCalled(),
    soren: fakeSoren().soren,
  });
  return { api, logged };
}

function bearer(token: string): RequestInit {
  return { headers: { authorization: `Bearer ${token}` } };
}

/** Starts `server` on a free local port, closed when the test ends. */
async function listening(server: Server): Promise<number> {
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  onTestFinished(async () => {
    if (server.listening) {
      await closed(server);
    }
  });
  return (server.address() as AddressInfo).port;
}

async function closed(server: Server): Promise<void> {
  await new Promise((resolve) => {
    server.close(resolve);
  });
}

/** A key set URL on a server that answers every request with a 503. */
async function unavailableKeySet(): Promise<URL> {
  const server = createServer((_request, response) => {
    response.writeHead(unavailable).end();
  });
  const port = await listening(server);
  return new URL(`http://127.0.0.1:${port}/protocol/openid-connect/certs`);
}

/** A key set URL on a port nothing listens on, as when the issuer is down. */
async function unreachableKeySet(): Promise<URL> {
  const server = createServer();
  const port = await listening(server);
  await closed(server);
  return new URL(`http://127.0.0.1:${port}/protocol/openid-connect/certs`);
}

/** The Manifest every signed-in User gets, for a User named `name`, with the fake Soren's Collections. */
function manifestNaming(name: string) {
  return {
    user: { id: userId, name },
    sections: [{ id: "notes" }, { id: "assistant" }, { id: "search" }],
    collections,
  };
}

describe("GET /v0/manifest", () => {
  it("answers the Manifest of the user the token belongs to", async () => {
    const { api, logged } = apiWith();
    const token = await signToken({
      claims: { [username]: "alice" },
    });

    const response = await api.request("/v0/manifest", bearer(token));

    expect(response.status).toBe(ok);
    expect(await response.json()).toStrictEqual(manifestNaming("alice"));
    expect(logged).toStrictEqual([]);
  });

  it.each<[string, () => Promise<string>]>([
    ["no preferred_username", () => signToken({ without: [username] })],
    [
      "an empty preferred_username",
      () => signToken({ claims: { [username]: "" } }),
    ],
    [
      "a preferred_username that is not text",
      () => signToken({ claims: { [username]: 123 } }),
    ],
  ])(
    "names the user by their sub when the token has %s",
    async (_case, token) => {
      const { api } = apiWith();

      const response = await api.request("/v0/manifest", bearer(await token()));

      expect(response.status).toBe(ok);
      expect(await response.json()).toStrictEqual(manifestNaming(userId));
    },
  );

  it.each(["bearer", "BEARER", "Bearer "])(
    "reads the scheme %j case-insensitively, with any number of spaces",
    async (scheme) => {
      const { api } = apiWith();

      const response = await api.request("/v0/manifest", {
        headers: { authorization: `${scheme} ${await signToken()}` },
      });

      expect(response.status).toBe(ok);
      expect(await response.json()).toStrictEqual(manifestNaming(userId));
    },
  );

  it("accepts a token whose aud lists the API among others", async () => {
    const { api } = apiWith();
    const token = await signToken({
      claims: { aud: ["account", "nanite-api"] },
    });

    const response = await api.request("/v0/manifest", bearer(token));

    expect(response.status).toBe(ok);
  });

  it.each<[string, () => Promise<RequestInit>]>([
    ["no Authorization header", () => Promise.resolve({})],
    [
      "a scheme other than Bearer",
      async () => ({
        headers: { authorization: `Basic ${await signToken()}` },
      }),
    ],
    ["a Bearer with no token", () => Promise.resolve(bearer(""))],
    ["a malformed token", () => Promise.resolve(bearer("not.a.token"))],
    [
      "a token signed by a key the issuer does not publish",
      async () => bearer(await signToken({ signer: untrusted })),
    ],
    [
      "an expired token",
      async () =>
        bearer(
          await signToken({
            claims: { exp: secondsFromNow(-anHour) },
          }),
        ),
    ],
    [
      "a token for another audience",
      async () => bearer(await signToken({ claims: { aud: "account" } })),
    ],
    [
      "a token from another issuer",
      async () =>
        bearer(
          await signToken({
            claims: { iss: "http://elsewhere.test/realms/nanite" },
          }),
        ),
    ],
    [
      "a token that never expires",
      async () => bearer(await signToken({ without: ["exp"] })),
    ],
    [
      "a token with no sub",
      async () => bearer(await signToken({ without: ["sub"] })),
    ],
    [
      "a token whose sub is not text",
      async () => bearer(await signToken({ claims: { sub: 123 } })),
    ],
  ])("answers 401 to %s, and logs nothing", async (_case, init) => {
    const { api, logged } = apiWith();

    const response = await api.request("/v0/manifest", await init());

    expect(response.status).toBe(unauthorized);
    expect(await response.json()).toStrictEqual(signIn);
    expect(logged).toStrictEqual([]);
  });

  it("answers 500 and logs why when the key set answers other than 200", async () => {
    const { api, logged } = apiWith(
      verifier(createRemoteJWKSet(await unavailableKeySet())),
    );

    const response = await api.request(
      "/v0/manifest",
      bearer(await signToken()),
    );

    expect(response.status).toBe(failed);
    expect(await response.json()).toStrictEqual({
      error: "Something went wrong.",
    });
    expect(logged).toStrictEqual([
      {
        message: "Request failed",
        cause: expect.objectContaining({
          message: "Expected 200 OK from the JSON Web Key Set HTTP response",
        }),
      },
    ]);
  });

  it("answers 500 and logs why when the key set cannot be reached", async () => {
    const { api, logged } = apiWith(
      verifier(createRemoteJWKSet(await unreachableKeySet())),
    );

    const response = await api.request(
      "/v0/manifest",
      bearer(await signToken()),
    );

    expect(response.status).toBe(failed);
    expect(logged).toStrictEqual([
      {
        message: "Request failed",
        cause: expect.objectContaining({
          cause: expect.objectContaining({ code: "ECONNREFUSED" }),
        }),
      },
    ]);
  });
});

describe("an unknown path under /v0", () => {
  const unknownPaths = ["/v0", "/v0/nowhere", "/v0/manifest/deeper"];

  it.each(unknownPaths)(
    "answers 401 to %s without a token, so routes cannot be probed",
    async (path) => {
      const { api } = apiWith();

      const response = await api.request(path);

      expect(response.status).toBe(unauthorized);
      expect(await response.json()).toStrictEqual(signIn);
    },
  );

  it.each(unknownPaths)(
    "answers 404 to %s with a valid token",
    async (path) => {
      const { api } = apiWith();

      const response = await api.request(path, bearer(await signToken()));

      expect(response.status).toBe(notFound);
      expect(await response.json()).toStrictEqual({ error: "No such route." });
    },
  );
});
