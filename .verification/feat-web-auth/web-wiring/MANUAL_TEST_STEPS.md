# Manual test steps: sign in to the web app with Keycloak (web-wiring)

Everything runs from the repository root. Port **5173** is required: Keycloak's `nanite-web`
client accepts only `http://localhost:5173/auth/callback`.

## Setup

1. `pnpm install`
2. The database: `docker compose -f services/api/compose.yaml up -d --wait database`.
   Keycloak with the current realm: `docker compose -f services/api/compose.yaml up -d --force-recreate --wait keycloak`.
   Skip the Keycloak command if it is already healthy with the current realm (for example, the
   orchestrator recreated it from the main checkout). Never force-recreate `database`.
3. The web app: `pnpm dev` (Vite on http://localhost:5173). Use a normal Chrome window (not
   incognito), with no other tab on localhost:5173.

The realm's user is `alice`, password `alice`.

## Steps

1. Run `pnpm --filter @nanite/app-web test`.
   **Expect:** `Test Files 8 passed (8)`, `Tests 44 passed (44)`, including
   `test/signing-in.test.tsx` (11 tests). (log: `repeat-runs.log`)
2. Open http://localhost:5173/notes.
   **Expect:** the header shows the nav links on the left and a **Sign in** button on the right;
   the header does not change height when the button appears. (screenshot: `01-signed-out.png`)
3. Click **Sign in**, then press the browser's **Back** button on Keycloak's "Sign in to your
   account" page.
   **Expect:** you are back on /notes, and the header shows **Sign in**, enabled, with no error.
   (screenshots: `02-keycloak-login.png`, `03-back-from-keycloak.png`,
   `chrome-dev-back-from-keycloak.jpg`)
4. Open http://localhost:5173/notes?x=1, click **Sign in**, and sign in as `alice` / `alice`.
   **Expect:** "Signing in…" may flash on /auth/callback (often too fast to see), then you land on
   http://localhost:5173/notes?x=1 with `alice` and **Sign out** in the header.
   (recording: `flow.webm`; screenshots: `04-callback-signing-in.png`, `05-signed-in-on-notes.png`.
   The recording starts from /notes without a query; the query is covered by `signing-in.test.tsx`.)
5. Press **Back** once.
   **Expect:** you do not see the callback or any error: the tab lands on http://localhost:5173/
   (Home), still signed in as `alice`. Press **Back** again: /notes. (screenshots:
   `06-back-after-sign-in.png`, `07-back-twice-after-sign-in.png`; see SUMMARY "Risk note")
6. Open http://localhost:5173/notes and reload the page.
   **Expect:** still signed in as `alice`. (screenshot: `08-reloaded-still-signed-in.png`)
7. Open a **new tab** at http://localhost:5173/about.
   **Expect:** it shows **Sign in** (a new tab starts signed out). Click it: you come back to
   /about signed in as `alice` without being asked for a password. Close the tab.
   (screenshots: `09-new-tab-signed-out.png`, `10-new-tab-signed-in-by-sso.png`;
   recording: `flow-new-tab.webm`)
8. In the first tab, open DevTools → Console and run
   `copy(JSON.parse(sessionStorage.getItem("oidc.user:http://localhost:8180/realms/nanite:nanite-web")).access_token)`.
   In a terminal, start the API with `pnpm dev:api`, then run
   `curl -i -H "Authorization: Bearer <paste>" localhost:8787/v0/hello`. Stop the API (Ctrl-C).
   **Expect:** `HTTP/1.1 200 OK` and `{"message":"Hello, world!","userId":"<alice's sub>"}`
   (without the header: `401`). (log: `record.log`, "step 5")
9. Click **Sign out**.
   **Expect:** the tab goes to Keycloak and comes back to http://localhost:5173/ showing
   **Sign in**. Click **Sign in**: Keycloak asks for the password again. Sign in as `alice`.
   (screenshots: `11-signed-out-back-home.png`, `12-password-asked-again.png`)
10. Run `docker compose -f services/api/compose.yaml stop keycloak`, **reload the app**, then
    click **Sign out** at once.
    **Expect:** after the reload the header still shows `alice` and **Sign out**
    (`13-keycloak-down-reloaded-signed-in.png`). After clicking **Sign out**, the header shows
    **Sign in** with no error, and in DevTools →
    Application → Session storage there is no `oidc.user:` key.
    (screenshots: `13-keycloak-down-reloaded-signed-in.png`, `14-signed-out-with-keycloak-down.png`)
11. Run `docker compose -f services/api/compose.yaml start keycloak` and wait until
    `docker compose -f services/api/compose.yaml ps keycloak` says `healthy`. Then open
    http://localhost:5173/auth/callback?error=access_denied&state=unknown.
    **Expect:** the heading "Signing in didn't work", the line "Use Sign in at the top of the page
    to try again.", a **Go to Home** link (to /), and the alert "Signing in didn't work. Try again."
    in the header beside **Sign in**. (screenshot: `15-callback-failed.png`)
12. On that failure page, click **Sign in** in the header, and sign in as `alice` / `alice` if
    Keycloak asks (its SSO session from step 9 may still be live, since step 10 signed out of the
    app while Keycloak was down).
    **Expect:** you land on http://localhost:5173/ (Home), not back on /auth/callback, with
    `alice` and **Sign out** in the header. (screenshot: `16-signed-in-again-from-failed-callback.png`;
    recording: `retry-from-failed-callback.webm`; log: `record-retry.log`)

Scripted versions: `record.mjs` (steps 2–10), `record-back.mjs` (steps 3 and 5 in detail),
`record-failure.mjs` (step 11), `record-retry.mjs` (steps 11–12). Run each from `apps/web` with
`node --input-type=module < ../../.verification/feat-web-auth/web-wiring/<script>`.

## Not covered

- Sending the token from the app to the API (out of scope until the first real `/v0` route).
- A Session that expires or is ended elsewhere while the app is open (plan "Known limitations").
- Browsers other than Chrome/Chromium.
