# Manual test steps: web-shells (Public Shell, Authed Shell, Manifest state, dev proxy)

All commands run from the repo root. Paths below are relative to it.
`E=.verification/feat-public-and-authed-shells/web-shells`

## Setup

```sh
pnpm install
pnpm --filter @nanite/app-web exec playwright install chromium   # first run on a machine only
```

Ports 5181 and 18787 must be free for step 9 (`curl -s localhost:5181` and
`curl -s localhost:18787` both fail). Real sign-in through Keycloak is not covered here: Keycloak
accepts only port 5173 (see "Not covered").

If a Vitest run fails with only "Failed to fetch dynamically imported module:
http://localhost:23315/…" and no assertion failure, another worktree's run took the same port at
the same moment. Run it once more.

## Steps

1. `pnpm --filter @nanite/app-web test`
   **Expect:** `Test Files  10 passed (10)`, `Tests  61 passed (61)`, exit 0. (Before this node: 8
   files, 46 tests.) (evidence: `app-tests-verbose.log`, `00-baseline.log`)

2. A7, signed out on a signed-in page:
   `pnpm --filter @nanite/app-web exec vitest run test/opening-signed-in-pages.test.tsx -t "opening a signed-in page signed out"`
   **Expect:** 2 passed: "asks the User to sign in, and comes back to the page and query" (heading
   "Sign in to continue", text "Sign in to open Notes.", no "Notes" heading; the "Sign in" inside
   `main` records the redirect `/notes?x=1`; that button then reads "Signing in…" and is disabled,
   the Account shows a disabled "Signing in…"; after `identity.comeBack()` the prompt's "Sign in" is
   enabled) and "names the Assistant on its own page" ("Sign in to open Assistant.").
   Screenshots: `01-sign-in-prompt.png`, `02-signing-in.png`.

3. A8, A9, A13, signed in on a signed-in page:
   `pnpm --filter @nanite/app-web exec vitest run test/opening-signed-in-pages.test.tsx -t "opening a signed-in page signed in"`
   **Expect:** 3 passed: the held Manifest shows a `status` "Loading…" and no Primary navigation,
   then after `release()` the "Notes" heading and the navigation (A8); a Manifest listing only
   `assistant` gives links Home, Assistant, About and `/notes` shows "Not found" (A9); the Account
   reads "alice" then "Alice Liddell" once the Manifest loads (A13).
   Screenshots: `03-loading-screen.png`, `05-loaded-notes.png`.

4. A10, public pages:
   `pnpm --filter @nanite/app-web exec vitest run test/opening-signed-in-pages.test.tsx -t "public pages"`
   **Expect:** 3 passed: `/` and `/about` show their headings with links Home, About while the
   Manifest is held, then Home, Notes, Assistant, About after `release()`; with
   `failing: "unavailable"`, `/` shows links Home, About and no alert.
   Screenshot: `06-home-manifest-failed.png`.

5. A11, a failed Manifest:
   `pnpm --filter @nanite/app-web exec vitest run test/opening-signed-in-pages.test.tsx -t "when the Manifest fails"`
   **Expect:** 4 passed (the filter also matches step 4's "shows no error, and no Section links,
   when the Manifest fails"): alert "Could not load the app. Check your connection, then try again." with
   "Try again"; "Your Session has ended. Sign out, then sign in again." for `unauthorized`; after
   `succeed()`, "Try again" shows the Notes page and `calls` is 2.
   Screenshot: `04-failed-manifest.png`.

6. A12, signing out:
   `pnpm --filter @nanite/app-web exec vitest run test/opening-signed-in-pages.test.tsx -t "signing out on a signed-in page"`
   **Expect:** 1 passed: after "Sign out", "Sign in to continue", links Home, About, and `calls`
   still 1.

7. A18, nothing remounts on sign-in:
   `pnpm --filter @nanite/app-web exec vitest run test/signing-in.test.tsx -t "finishes signing in at the callback|loads the Manifest again"`
   **Expect:** 2 passed. The callback test still asserts `identity.calls` is
   `["handleSignInCallback", "storedUser"]` (unchanged line) and now also `manifest.calls` is 1. The
   second signs in again as alice from `/` and sees the links drop while the callback completes,
   then come back, with `calls` 2.

8. A21, a lazy screen's `Loading…` below the header:
   `pnpm --filter @nanite/app-web exec vitest run test/loading-a-page.test.tsx`
   **Expect:** 2 passed: for `PublicShell`, and for `AuthedShell` once the Manifest has loaded, the
   Primary navigation and a `status` "Loading…" inside `main` are both visible.

9. Dev proxy (code for A15/A24): `bash $E/proxy-check.sh`
   **Expect:** the first `curl` answers `HTTP/1.1 401 Unauthorized` with a body whose `reached` is
   `{"method":"GET","path":"/v0/manifest","host":"localhost:18787","authorization":"Bearer test-token"}`:
   the dev server on 5181 forwarded `/api/v0/manifest` to the target at `/v0/manifest` (`/api`
   stripped, `changeOrigin` rewrote the host, the token passed through). The second prints `200`
   (the app itself is not proxied). Afterwards both ports are free again. (evidence:
   `proxy-check.log`)

10. Proxy and base URL code:
    `grep -n "loadEnv\|API_PROXY_TARGET\|8787\|proxy\|changeOrigin\|rewrite" apps/web/vite.config.ts; grep -n "VITE_API_BASE_URL\|/api" apps/web/src/config.ts apps/web/src/vite-env.d.ts`
    **Expect:** `loadEnv(mode, appDir, "")`, default `http://localhost:8787`, `"/api/"` with
    `changeOrigin: true` and a `rewrite` stripping `/api`, used by both `server` and `preview`;
    `apiBaseUrl` is `import.meta.env.VITE_API_BASE_URL || defaultApiBaseUrl` with
    `defaultApiBaseUrl = "/api"`; `ImportMetaEnv` declares `VITE_API_BASE_URL`.

11. A20: `cat apps/web/.env.example; git check-ignore apps/web/.env.example; echo "exit=$?"`
    **Expect:** the file names `VITE_API_BASE_URL` (default `/api`) and `API_PROXY_TARGET`
    (default `http://localhost:8787`), says another origin needs CORS on that server and that
    `pnpm dev` needs the API running; `check-ignore` prints nothing and `exit=1` (not ignored).
    `git check-ignore -v` prints `.gitignore:71:!.env.example`, the negation rule that keeps it
    tracked. (evidence: `a20-env-example.log`)

12. A14: `git diff main -- apps/web/test`
    **Expect:** changes to existing tests only in `renderApp.tsx` (signed-in default, the
    `manifest` option and return value), `recovering-from-a-broken-page.test.tsx` (`PublicShell` and
    `ManifestStateProvider` in place of `Shell`), `navigation.test.tsx` (waits for the Manifest's
    Assistant link) and `signing-in.test.tsx` (`manifest.calls` is 1 in the callback test, plus the
    new A18 test). (evidence: `a14-test-diff.log`)

13. Red tests: `node $E/red-tests.mjs`
    **Expect:** 12 lines, each `red, restored=true`, exit 0; `red-tests.log` rewritten. Takes about
    3 minutes (the A21 bug makes its tests wait out their timeouts). `git status` is unchanged
    afterwards.

14. Screenshots: `bash $E/screenshots.sh`
    **Expect:** `Tests  6 passed (6)`, the six PNGs listed, and no `zz-evidence-screenshots` file
    left in `apps/web/test/`.

## Not covered

- Real sign-in with Keycloak and the real API (A15, A24): Keycloak accepts only port 5173, so the
  orchestrator runs these against the real stack.
- The real API answering through the proxy: step 9 uses a stand-in HTTP server on 18787, not
  `pnpm dev:api` (which needs the compose stack).
