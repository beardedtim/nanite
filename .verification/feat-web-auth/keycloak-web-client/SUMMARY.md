# Summary: keycloak-web-client

## Files changed

- `services/api/keycloak/nanite-realm.json`: a second client, `nanite-web`: public, OIDC,
  `standardFlowEnabled: true`, `directAccessGrantsEnabled: false`, `implicitFlowEnabled: false`,
  `redirectUris: ["http://localhost:5173/auth/callback"]`, `webOrigins: ["http://localhost:5173"]`,
  attributes `pkce.code.challenge.method: S256` and `post.logout.redirect.uris: http://localhost:5173/`,
  and the same `nanite-api audience` mapper as `nanite-dev`. Written in the file's style; `pnpm fmt`
  left it unchanged.
- `services/api/compose.yaml`: the comment above `keycloak` now says the realm has two public clients
  that both add `nanite-api` to `aud`, keeps the `nanite-dev` curl recipe, and describes `nanite-web`
  (Authorization Code + PKCE S256 only, no password grant or implicit flow, the exact sign-in and
  sign-out URIs and CORS origin, so the web app must run on 5173).

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| `up -d --force-recreate --wait keycloak` imports the new JSON and turns healthy | `up-wait.log` |
| The auth endpoint gives the login page to `nanite-web` with an S256 challenge and the exact redirect URI | `check-web-client.log` |
| A wrong redirect URI is refused (400 "Invalid parameter: redirect_uri") | `check-web-client.log`, `red3.log` |
| Keycloak 26 enforces PKCE from the `pkce.code.challenge.method` attribute: no challenge gets `invalid_request` "Missing parameter: code_challenge_method", `plain` is refused too, and a wrong verifier gets `invalid_grant` "PKCE verification failed" | `check-web-client.log`, `red1.log` |
| The password grant on `nanite-web` is refused (400 `unauthorized_client`) | `check-web-client.log`, `red2.log` |
| The implicit flow is refused | `check-web-client.log`, `red7.log` |
| A full code + PKCE round trip by curl gives alice an access token with `aud` `nanite-api`, `azp` `nanite-web` and the pinned `iss` | `check-web-client.log`, `red5.log` |
| The token endpoint allows CORS from `http://localhost:5173` | `check-web-client.log`, `red6.log` |
| The `post.logout.redirect.uris` attribute is accepted: logout redirects to `http://localhost:5173/`, another URI gets 400 "Invalid redirect uri" | `check-web-client.log`, `red4.log` |
| `nanite-dev` still issues alice a token through the password grant | `check-web-client.log` (and every red log) |
| `pnpm test:slow`: services/api 47/47, adapters 20/20, same as baseline | `test-slow.log`, `00-baseline-test-slow.log` |
| Final `pnpm code-check` exit 0 | `code-check.log` |

## Deviations from the plan

- The plan's JSON is `jsonc` with comments; the realm file is plain JSON, so the comments' content
  went into `compose.yaml` instead.
- The check script also covers things the node row does not list but §1 sets: the implicit flow, the
  `plain` method, the CORS origin, the audience on a `nanite-web` token (through a curl-driven sign-in),
  and the post-logout URI.

## Unverified

- Logout with a live session and an `id_token_hint` (what `oidc-client-ts` sends) was not run; the
  logout checks run without a session. `web-wiring`'s manual round trip covers it.
- Refresh-token renewal on `nanite-web` was not exercised.
