# Manual test steps: sign in to the web app with Keycloak (feat/web-auth)

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-web-auth/evidence.tar.xz -C .verification/feat-web-auth`.

For a person or agent with no other context. Run everything from the repository root on
`feat/web-auth`. Each node's own, more detailed steps are in `<node>/MANUAL_TEST_STEPS.md`.

## Setup

1. `pnpm install --frozen-lockfile`
2. Docker running. Start the database without recreating it:
   `docker compose -f services/api/compose.yaml up -d --wait database`
3. Load the current realm into Keycloak:
   `docker compose -f services/api/compose.yaml up -d --force-recreate --wait keycloak`
4. Port **5173** free (Keycloak's `nanite-web` client accepts only
   `http://localhost:5173/auth/callback`). Start the app with `pnpm dev`.
5. First run on a machine only: `pnpm --filter @nanite/app-web exec playwright install chromium`.

The realm's user is `alice`, password `alice`.

## Steps

### Checks

1. `timeout 600 pnpm code-check; echo exit=$?`
   **Expect:** no diagnostics, `exit=0`; tests: use-cases 202, components 34, adapters 117,
   widgets 39, features 71, app-web 44. (log: `06-merge-web-wiring-check.log`)
2. `timeout 600 pnpm test:slow; echo exit=$?`
   **Expect:** services/api 47, adapters contract 20, `exit=0`. (log: `whole/test-slow.log`)

### Keycloak's `nanite-web` client

3. `bash .verification/feat-web-auth/keycloak-web-client/check-web-client.sh; echo exit=$?`
   **Expect:** 15 `PASS` lines (PKCE S256 required, exact redirect URI, no password grant, no
   implicit flow, CORS from :5173, `aud` `nanite-api` on the token, exact post-logout URI,
   `nanite-dev` unchanged), `ALL PASS`, `exit=0`. (log: `whole/keycloak-client.log`)

### Domain, adapters and lint (no UI)

4. `(cd packages/use-cases && timeout 60 node --input-type=module < ../../.verification/feat-web-auth/sign-in-abandoned/drive.mjs); echo exit=$?`
   **Expect:** the real identity use-cases on the in-memory identity: restore, sign-in, the page
   coming back (`signInAbandoned` → signed out), both restore/callback orders, sign-out (also
   when the provider fails), an unsafe return path (→ `/`), a failed callback that a later
   restore does not wipe. Every check `OK`, `all scenarios OK`, `exit=0`.
   (log: `whole/identity-drive.log`)
5. `timeout 300 bash .verification/feat-web-auth/oidc-adapter/plant-oidc-imports.sh; echo exit=$?`
   **Expect:** `import "oidc-client-ts"` refused in use-cases, apps, components, widgets and
   features; accepted in adapters; the older bans still hold; `all cases OK`, `exit=0`.
   (log: `whole/lint-plants.log`)
6. `(cd packages/adapters && timeout 60 node --input-type=module < ../../.verification/feat-web-auth/oidc-adapter/library-probe.mjs); echo exit=$?`
   **Expect:** what the app relies on in oidc-client-ts 3.5.0, every line `OK`, `all probes OK`,
   `exit=0`. (log: `whole/library-probe.log`)

### The web app against the real Keycloak (http://localhost:5173)

Scripted as `whole/round-trip.mjs` (run from `apps/web`:
`node --input-type=module < ../../.verification/feat-web-auth/whole/round-trip.mjs`); it starts and
stops `pnpm dev:api` itself and stops and starts Keycloak for step 15. Screenshots `whole/s*.png`,
video `whole/orchestrator-flow.webm`, log `whole/steps.log`.

7. Open http://localhost:5173/notes.
   **Expect:** a **Sign in** button at the right of the header; the header does not change height
   when it appears. (`whole/s02-signed-out.png`)
8. Click **Sign in**, then press the browser's **Back** on Keycloak's "Sign in to your account" page.
   **Expect:** back on /notes with **Sign in** enabled and no error. (`whole/s03b-back-from-keycloak.png`)
9. Open http://localhost:5173/notes?x=1, click **Sign in**, sign in as `alice` / `alice`.
   **Expect:** "Signing in…" may flash; you land on /notes?x=1 with `alice` and **Sign out**.
   (`whole/s04-signed-in-on-notes.png`)
10. Press **Back** once.
    **Expect:** no callback page and no error: Home, still signed in as `alice`. **Back** again:
    /notes?x=1. (`whole/s05a-back-after-sign-in.png`)
11. Open http://localhost:5173/notes and reload. **Expect:** still `alice`. (`whole/s06-reloaded.png`)
12. Open a new tab at http://localhost:5173/about.
    **Expect:** **Sign in**; clicking it returns to /about as `alice` without a password page.
    Close the tab. (`whole/s07a-new-tab-signed-out.png`, `whole/s07b-new-tab-sso.png`)
13. In the first tab's DevTools console:
    `copy(JSON.parse(sessionStorage.getItem("oidc.user:http://localhost:8180/realms/nanite:nanite-web")).access_token)`.
    Start `pnpm dev:api`, run `curl -i -H "Authorization: Bearer <paste>" localhost:8787/v0/hello`,
    then stop the API.
    **Expect:** `HTTP/1.1 200 OK` and `{"message":"Hello, world!","userId":"<alice's sub>"}`;
    without the header, `401`. (`whole/steps.log`)
14. Click **Sign out**.
    **Expect:** Keycloak, then back on http://localhost:5173/ with **Sign in**. Clicking **Sign in**
    asks for the password again; sign in as `alice`. (`whole/s09a-signed-out.png`, `whole/s09b-password-asked.png`)
15. `docker compose -f services/api/compose.yaml stop keycloak`, **reload the app**, then click
    **Sign out**.
    **Expect:** after the reload, still `alice`; after **Sign out**, **Sign in** with no error, and
    no `oidc.user:` key in Session storage. (`whole/s10a-keycloak-down-reloaded.png`, `whole/s10b-signed-out-keycloak-down.png`)
16. `docker compose -f services/api/compose.yaml start keycloak`, wait for `healthy`, then open
    http://localhost:5173/auth/callback?error=access_denied&state=unknown.
    **Expect:** the heading "Signing in didn't work", "Use Sign in at the top of the page to try
    again.", a **Go to Home** link, and the header alert "Signing in didn't work. Try again." beside
    **Sign in**. (`whole/s11-callback-failed.png`)
17. On that page, click **Sign in** (sign in as `alice` if Keycloak asks).
    **Expect:** you land on http://localhost:5173/ as `alice`, not back on /auth/callback.
    (`whole/s12-signed-in-again.png`)

Stop the dev server afterwards. Leave Keycloak running or stop it with `stop` (never `down`).

## Not covered

- Back from Keycloak's page with a real back/forward-cache restore: headless Playwright reloads
  instead. The implementer checked it once in a person's Chrome (`web-wiring/chrome-back-from-keycloak.log`).
- Sending the token from the app to the API, and a Session that expires while the app is open
  (out of scope; plan "Known limitations").
- Narrow viewports, and browsers other than Chromium.
