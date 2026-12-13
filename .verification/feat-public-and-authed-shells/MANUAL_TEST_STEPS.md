# Manual test steps: public pages in a Public Shell, signed-in pages in an Authed Shell

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-public-and-authed-shells/evidence.tar.xz -C .verification/feat-public-and-authed-shells`.

For the whole change on `feat/public-and-authed-shells`. Run every step from the repo root. Each
node's own steps (more detailed) are in `api-manifest/`, `domain/`, `adapters/`, `web-shells/` and
`docs/` beside this file.

## Setup

```sh
pnpm install
pnpm --filter @nanite/app-web exec playwright install chromium   # first run on a machine only
docker compose -f services/api/compose.yaml up -d --wait          # Postgres and Keycloak
```

Docker must be running for the slow tests. Port 5173 must be free (Keycloak only accepts it).

## Steps

1. `pnpm code-check; echo "exit=$?"`
   **Expect:** `exit=0`, no warnings; tests lib 6, components 34, use-cases 268, adapters 164,
   widgets 41, features 71, app-web 61. If it fails only with "Failed to fetch dynamically imported
   module: http://localhost:23315/…" another Vitest browser run started at the same moment; rerun
   once. (evidence: `final/A19-code-check.log`)
2. `pnpm test:slow; echo "exit=$?"`
   **Expect:** `exit=0`; `services/api` 50 passed; `packages/adapters` 3 files, 37 passed.
   (evidence: `final/A26-test-slow.log`)
3. `grep -rn "v0/hello" services packages apps --include='*.ts' --include='*.tsx'; echo "exit=$?"`
   **Expect:** no output, `exit=1`. (evidence: `final/A2-grep.log`)
4. `bash .verification/feat-public-and-authed-shells/adapters/a4-route-probes.sh; echo "exit=$?"`
   **Expect:** two `PROBE FAILED THE RUN AS EXPECTED` sections, naming `GET /v0/unused` and "the
   client uses a route the API does not offer: GET /v0/manifests", each `restore: cmp identical`, and
   `exit=0`. Takes a few minutes. (evidence: `final/A4-probes.log`)
5. `pnpm --filter @nanite/app-web exec vitest run --reporter=verbose`
   **Expect:** 61 passed, including `opening-signed-in-pages.test.tsx` (sign-in prompt, held
   Manifest, Manifest listing only the Assistant, public pages, a failed Manifest and Try again,
   signing out, the Manifest's name), `signing-in.test.tsx` (callback with `identity.calls`
   `["handleSignInCallback", "storedUser"]` and Manifest `calls` 1; the same User signing in again
   loads it again), and `loading-a-page.test.tsx`. (evidence: `final/A7-A14-A18-A21-app.log`)
6. `bash .verification/feat-public-and-authed-shells/final/A16-keycloak-token.sh` with `pnpm dev:api`
   and `pnpm dev` running in other terminals.
   **Expect:** `{"user":{"id":"…","name":"alice"},"sections":[{"id":"notes"},{"id":"assistant"}]}`
   twice (direct, then through the dev proxy), then `{"error":"Sign in to use the API."} 401`.
   (evidence: `final/A16-keycloak-token.log`)
7. With `pnpm dev:api` and `pnpm dev` running, open `http://localhost:5173/notes` in a fresh browser
   tab.
   **Expect:** links Home, About; "Sign in to continue", "Sign in to open Notes." and a Sign in
   button. (evidence: `final/A15-1-signed-out-prompt.jpg`)
8. Click that Sign in button, sign in as `alice` / `alice` on Keycloak.
   **Expect:** back on `/notes`: links Home, Notes, Assistant, About; Account "alice"; the Notes page.
   The browser's network panel shows `GET http://localhost:5173/api/v0/manifest` answered 200 with an
   `Authorization: Bearer …` header. (evidence: `final/A15-2-signed-in-notes.jpg`)
9. Stop `pnpm dev`; start `API_PROXY_TARGET=http://localhost:1 pnpm dev`; reload `/notes`.
   **Expect:** header with Home, About and Sign out; the alert "Could not load the app. Check your
   connection, then try again." with Try again. (evidence: `final/A15-3-proxy-target-down.jpg`)
10. Stop `pnpm dev`; write `API_PROXY_TARGET=http://localhost:1` into `apps/web/.env.local`; start
    `pnpm dev` with no variable in the shell; reload `/notes`.
    **Expect:** the same alert. Delete `apps/web/.env.local` afterwards.
11. Stop `pnpm dev`; start `VITE_API_BASE_URL=http://localhost:8787 pnpm dev`; reload `/notes`.
    **Expect:** the network panel shows `GET http://localhost:8787/v0/manifest` refused by CORS, and
    the same alert.
12. `grep -n "Manifest" .docs/GLOSSARY.md .docs/ARCHITECTURE.md .docs/adr/0005-*.md; grep -n "httpManifestApi" packages/adapters/AGENTS.md; grep -n "routeOwners" .docs/TESTING.md`
    **Expect:** matches in every file. (evidence: `final/A17-greps.log`)
13. Stop every server you started.

## Not covered

- Production hosting: a real API URL, CORS on the API (its preflight currently gets a 401), HTTPS.
- A Session that ends while a page is open, beyond what a failed Manifest shows.
- A Manifest request that never settles (the loading screen stays, with no way out).
