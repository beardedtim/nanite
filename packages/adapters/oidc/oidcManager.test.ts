import { afterEach, describe, expect, it } from "vitest";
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

function identityOnTheRealManager() {
  return createOidcIdentity(
    createOidcManager({ authority, clientId, origin: "http://localhost:5173" }),
  );
}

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
    ).resolves.toStrictEqual({ id: "user-1", name: "alice" });
  });

  it("does not read a session from localStorage", async () => {
    globalThis.localStorage.setItem(
      storageKey,
      storedSession(nowInSeconds() + tokenLifetimeSeconds),
    );

    await expect(
      identityOnTheRealManager().storedUser(),
    ).resolves.toBeUndefined();
  });

  it("counts a stored session whose access token has expired as none", async () => {
    globalThis.sessionStorage.setItem(
      storageKey,
      storedSession(nowInSeconds() - 1),
    );

    await expect(
      identityOnTheRealManager().storedUser(),
    ).resolves.toBeUndefined();
  });
});
