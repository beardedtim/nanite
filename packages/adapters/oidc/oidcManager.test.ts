import { ok } from "@nanite/lib";
import { afterEach, describe, expect, it } from "vitest";
import { createOidcAccessToken } from "./oidcAccessToken";
import { createOidcIdentity } from "./oidcIdentity";
import { createOidcManager } from "./oidcManager";

// No request reaches the provider in these tests: reading the stored session
// needs no discovery document.
const authority = "http://localhost:8180/realms/nanite";
const clientId = "nanite-web";
const storageKey = `oidc.user:${authority}:${clientId}`;

/** A session as oidc-client-ts stores it after signing in. */
function storedSession(expiresAt: number): string {
  return JSON.stringify({
    // biome-ignore-start lint/style/useNamingConvention: oidc-client-ts's stored fields.
    id_token: "id-token",
    access_token: "access-token",
    refresh_token: "refresh-token",
    token_type: "Bearer",
    scope: "openid profile",
    profile: { sub: "user-1", preferred_username: "alice" },
    expires_at: expiresAt,
    // biome-ignore-end lint/style/useNamingConvention: oidc-client-ts's stored fields.
  });
}

const millisecondsPerSecond = 1000;
/** Keycloak's default access token lifetime. */
const tokenLifetimeSeconds = 300;

function nowInSeconds(): number {
  return Math.floor(Date.now() / millisecondsPerSecond);
}

function identityOnTheRealManager(
  options: { readonly authority?: string; readonly currentUrl?: string } = {},
) {
  const { currentUrl } = options;
  return createOidcIdentity(
    createOidcManager({
      authority: options.authority ?? authority,
      clientId,
      origin: "http://localhost:5173",
    }),
    currentUrl === undefined ? {} : { currentUrl: () => currentUrl },
  );
}

const appCallback = "http://localhost:5173/auth/callback";

/** A provider nobody answers at: the browser refuses the port. */
const unreachableAuthority = "http://127.0.0.1:9/realms/nanite";

describe("createOidcManager", () => {
  afterEach(() => {
    globalThis.sessionStorage.removeItem(storageKey);
    globalThis.localStorage.removeItem(storageKey);
  });

  it("reads the session from sessionStorage, under the authority and client", async () => {
    globalThis.sessionStorage.setItem(
      storageKey,
      storedSession(nowInSeconds() + tokenLifetimeSeconds),
    );

    await expect(
      identityOnTheRealManager().storedUser(),
    ).resolves.toStrictEqual(ok({ id: "user-1", name: "alice" }));
  });

  it("gives the stored session's access token to send to the API", async () => {
    globalThis.sessionStorage.setItem(
      storageKey,
      storedSession(nowInSeconds() + tokenLifetimeSeconds),
    );
    const manager = createOidcManager({
      authority,
      clientId,
      origin: "http://localhost:5173",
    });

    await expect(createOidcAccessToken(manager)()).resolves.toBe(
      "access-token",
    );
  });

  it("does not read a session from localStorage", async () => {
    globalThis.localStorage.setItem(
      storageKey,
      storedSession(nowInSeconds() + tokenLifetimeSeconds),
    );

    await expect(
      identityOnTheRealManager().storedUser(),
    ).resolves.toStrictEqual(ok(undefined));
  });

  it("counts a stored session whose access token has expired as none", async () => {
    globalThis.sessionStorage.setItem(
      storageKey,
      storedSession(nowInSeconds() - 1),
    );

    await expect(
      identityOnTheRealManager().storedUser(),
    ).resolves.toStrictEqual(ok(undefined));
  });

  it.each([
    ["holds no callback", appCallback],
    [
      "answers a sign-in that never started here",
      `${appCallback}?code=one&state=unknown`,
    ],
  ])("answers rejected when the URL %s", async (_, currentUrl) => {
    await expect(
      identityOnTheRealManager({ currentUrl }).handleSignInCallback(),
    ).resolves.toStrictEqual({
      ok: false,
      error: { kind: "rejected", detail: expect.any(String) },
    });
  });

  it("clears the session, then answers unavailable, when the provider can't be reached to sign out", async () => {
    const unreachableKey = `oidc.user:${unreachableAuthority}:${clientId}`;
    globalThis.sessionStorage.setItem(
      unreachableKey,
      storedSession(nowInSeconds() + tokenLifetimeSeconds),
    );
    const identity = identityOnTheRealManager({
      authority: unreachableAuthority,
    });

    await expect(identity.endSession()).resolves.toStrictEqual({
      ok: false,
      error: { kind: "unavailable", detail: expect.any(String) },
    });

    expect(globalThis.sessionStorage.getItem(unreachableKey)).toBeNull();
  });
});
