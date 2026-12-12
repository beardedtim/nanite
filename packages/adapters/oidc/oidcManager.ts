import { UserManager, WebStorageStateStore } from "oidc-client-ts";
import type { OidcManager } from "./oidcIdentity";

export interface OidcManagerOptions {
  /** The issuer, e.g. `http://localhost:8180/realms/nanite`. */
  readonly authority: string;
  /** The public client's ID, e.g. `nanite-web`. */
  readonly clientId: string;
  /** The app's origin; the callback is `${origin}/auth/callback`. */
  readonly origin: string;
}

/**
 * The OIDC client for a browser app: Authorization Code with PKCE (S256) as a
 * public client, with the session in `sessionStorage` and access tokens
 * renewed through the refresh token.
 */
export function createOidcManager({
  authority,
  clientId,
  origin,
}: OidcManagerOptions): OidcManager {
  return new UserManager({
    authority,
    // biome-ignore-start lint/style/useNamingConvention: oidc-client-ts's settings.
    client_id: clientId,
    redirect_uri: `${origin}/auth/callback`,
    post_logout_redirect_uri: `${origin}/`,
    response_type: "code",
    // biome-ignore-end lint/style/useNamingConvention: oidc-client-ts's settings.
    scope: "openid profile",
    // Deliberate, though it is the library's default today: the session must
    // live in sessionStorage (ADR 0003), whatever a later version defaults to.
    userStore: new WebStorageStateStore({ store: globalThis.sessionStorage }),
    automaticSilentRenew: true,
  });
}
