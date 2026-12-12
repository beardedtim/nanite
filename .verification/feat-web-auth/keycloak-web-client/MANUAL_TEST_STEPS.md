# Manual test steps: the `nanite-web` Keycloak client

Run every command from the repository root (the worktree, or the main checkout after the merge).
Needs Docker, curl, jq, openssl, base64 and bash.

## Setup

Nothing to install. Port 8180 must be free or already held by `nanite-api-keycloak-1`. These steps
touch only the `keycloak` service of the `nanite-api` compose project, never `database`. Recreating
it mounts `services/api/keycloak/` from the checkout you run it in.

## Steps

1. `docker compose -f services/api/compose.yaml up -d --force-recreate --wait keycloak; echo "exit=$?"`
   **Expect:** within about 30 seconds, `Container nanite-api-keycloak-1 Healthy` and `exit=0`.
   (recording: `up-wait.log`)

2. `bash .verification/feat-web-auth/keycloak-web-client/check-web-client.sh; echo "exit=$?"`
   **Expect:** 15 `PASS` lines, `ALL PASS`, `exit=0`. In particular (recording: `check-web-client.log`):
   - `good request: HTTP 200, title "Sign in to nanite"`: `nanite-web` with an S256 challenge and
     `redirect_uri=http://localhost:5173/auth/callback` gets the login page.
   - `wrong redirect URI (:5174): HTTP 400 , Invalid parameter: redirect_uri`.
   - `no code_challenge: -> http://localhost:5173/auth/callback?error=invalid_request&error_description=Missing+parameter%3A+code_challenge_method…`
     (no `code=`).
   - `plain challenge: -> …error=invalid_request…code+challenge+method+is+not+matching+the+configured+one…`.
   - `implicit flow: -> …#error=unauthorized_client…Implicit+flow+is+disabled+for+the+client…`.
   - `password grant on nanite-web: HTTP 400 {"error":"unauthorized_client","error_description":"Client not allowed for direct access grants"}`.
   - A full sign-in as alice/alice through the login form lands on the exact callback with a
     `code`; that code with a wrong `code_verifier` gets `400 … "PKCE verification failed: Code mismatch"`;
     a fresh code with the right verifier, sent with `Origin: http://localhost:5173`, gets an access
     token and an `Access-Control-Allow-Origin: http://localhost:5173` header.
   - `nanite-web payload: {"iss":"http://localhost:8180/realms/nanite","aud":"nanite-api","azp":"nanite-web","preferred_username":"alice","sub_present":true}`.
   - `logout to http://localhost:5173/: -> http://localhost:5173/` and
     `logout to http://evil.example/: HTTP 400, Invalid redirect uri`.
   - `nanite-dev payload: {…"aud":"nanite-api","azp":"nanite-dev","preferred_username":"alice"}`.

3. The login page in a browser: open
   `http://localhost:8180/realms/nanite/protocol/openid-connect/auth?client_id=nanite-web&response_type=code&scope=openid&redirect_uri=http%3A%2F%2Flocalhost%3A5173%2Fauth%2Fcallback&state=x&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256`
   **Expect:** Keycloak's "Sign in to nanite" page (tab title), headed "Sign in to your account".
   Signing in as alice/alice then sends the browser to
   `http://localhost:5173/auth/callback?state=x&…&code=…` (check the address bar); the page itself
   may be an error until `web-wiring` lands.

4. Same URL with `redirect_uri=http%3A%2F%2Flocalhost%3A5174%2Fauth%2Fcallback`.
   **Expect:** Keycloak's error page "Invalid parameter: redirect_uri".

5. `grep -n -A10 'two public clients' services/api/compose.yaml`
   **Expect:** comments describing `nanite-dev` (password grant, curl only) and `nanite-web`
   (Authorization Code + PKCE S256 only, the exact `:5173` callback, post-logout and CORS origin).

6. `pnpm test:slow; echo "exit=$?"`
   **Expect:** services/api 47 passed, packages/adapters 20 passed, `exit=0`. (recording: `test-slow.log`)

Leave Keycloak running afterwards; `web-wiring` uses it. To stop it only:
`docker compose -f services/api/compose.yaml stop keycloak` (never `down`).

## Not covered

- The web app's own sign-in (oidc-client-ts against this client): `web-wiring`'s manual round trip.
- Silent renew through the refresh token: not exercised here.
- Logout with a live session and `id_token_hint`: step 2 checks the redirect URI rule without a session.
