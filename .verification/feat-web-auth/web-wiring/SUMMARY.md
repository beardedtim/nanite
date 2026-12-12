# Summary: web-wiring

Plan §5, §7, the `signing-in.test.tsx` row, and manual steps 2–7 (with deviations 3, 4/6 and 7).

## Files changed

- `apps/web/src/App.tsx`: `AppAdapters.identity: Identity`; `SessionStateProvider` outermost
  among the state providers (above `<Router>`).
- `apps/web/src/main.tsx`: authority and client constants; `createOidcIdentity(createOidcManager(…))`
  built once at module scope, `origin` from `globalThis.location.origin`.
- `apps/web/src/state/SessionStateProvider.tsx` (new): `sessionReducer` state; restore on mount
  (ref-guarded for StrictMode); `signIn(returnTo)`, `signOut()` (fire and forget, never awaited)
  and `completeSignIn(): Promise<string>`; every use-case on **one** `createSerialQueue()`. No wouter.
- `apps/web/src/state/sessionStoreContext.ts` (new): `SessionStore`, `SessionStoreContext`,
  `useSessionStore` (throws without a provider).
- `apps/web/src/shell/Shell.tsx`: builds `AccountContract` (`signIn` passes path + `?query`, from
  `useLocation` + `useSearch`, or `/` from `/auth/callback`); renders `<Account />` beside
  `Navigation` in the header row.
- `apps/web/src/screens/auth-callback/AuthCallbackScreen.tsx` (new) and its `/auth/callback` route
  in `apps/web/src/routes.tsx` (not lazy; its path is `authCallbackPath` in the new
  `apps/web/src/paths.ts`, shared with `Shell`; a separate file because Biome's
  `useComponentExportOnlyModules` refuses a constant beside `AppRoutes`): `completeSignIn()` once (ref guard); on success
  (`state.status === "signedIn"`) `navigate(returnTo, { replace: true })`; while working
  `<p role="status">Signing in…</p>`; on failure (`state.status === "failed"`) the heading
  "Signing in didn't work", "Use Sign in at the top of the page to try again." and a **Go to Home**
  link (the error itself is the header's alert).
- `apps/web/test/renderApp.tsx`: `identity` option (default `createInMemoryIdentity()`), returns
  `identity`, and `goTo(path)` (in-app navigation, for the restore-first order).
- `apps/web/test/signing-in.test.tsx` (new): 11 tests.
- `apps/web/test/recovering-from-a-broken-page.test.tsx`: wraps the bare `Shell` in a
  `SessionStateProvider` (see Deviations).
- `.docs/GLOSSARY.md`: new **Identity** section: **User** widened (moved from Chat), **Session**,
  **Sign in**, **Sign out**.
- `.docs/adr/0003-web-signs-in-with-pkce-and-keeps-the-session-in-sessionstorage.md` (new),
  including the PKCE request in localStorage.

## Claims and evidence

| Claim | Evidence |
| ----- | -------- |
| Baseline app-web: 7 files, 33 tests passing | `00-baseline-app-web.log` |
| app-web now 8 files, 44 tests passing (3 runs in a row after review 1) | `repeat-runs.log`, `code-check.log` |
| Every behaviour in `signing-in.test.tsx` went red under a deliberate bug, restores byte-identical | `red-tests.md`, `red-runs.log`, `red.py` |
| `pnpm code-check` exits 0 with no diagnostics (run last) | `code-check.log` (`exit=0`) |
| Header does not jump: 49px with no Account (callback `completing`), with **Sign in**, and with `alice` + **Sign out** | `record.log` header heights ("step 2", "step 3: callback working", "step 3: landed"); `01-…`, `04-…`, `05-…png` |
| …and with the error alert (border at the same 49px, by eye only, no measurement) | `15-callback-failed.png` |
| Step 2–3: Sign in → Keycloak → alice → lands on /notes signed in | `record.log`, `flow.webm`, `04-…`, `05-…png` |
| Step 4: reload keeps the Session; a new tab starts signed out and signs in by SSO with no password | `record.log`, `08-…`, `09-…`, `10-…png`, `flow-new-tab.webm` |
| Step 5: the stored access token gets 200 from `/v0/hello` with alice's `sub` (401 without) | `record.log` "step 5", `dev-api.log` |
| Step 6: Sign out returns to `/` showing Sign in; Sign in then asks for the password | `record.log`, `11-…`, `12-…png` |
| Step 7 (deviation 6 order): Keycloak stopped, reload, Sign out → Sign in, no alert, sessionStorage empty | `record.log`, `13-…`, `14-…png` |
| Keycloak started again and healthy afterwards | `record.log` last line |
| A refused callback shows the failure page and the header alert; Go to Home goes to `/` | `record-failure.log`, `15-callback-failed.png` |
| Sign in from the failure page, real Keycloak: lands on `/` signed in as alice (review 1 blocker) | `record-retry.log`, `16-signed-in-again-from-failed-callback.png`, `retry-from-failed-callback.webm` |
| A used callback with a stored User ends on Home signed in (deviation 8) is pinned by an app test | `signing-in.test.tsx` "goes Home, still signed in, when a used callback is opened again"; `red-tests.md` #13 |

## Risk note: Back after signing in (real Keycloak)

What happens, seen 4 times (`record.log`, `record-back-dev.log`, `record-back-preview.log`,
`record-back-preview-bfcache.log`; screenshots `06-…`, `07-…`, `back-*-B-*.png`):

- History after signing in is `/notes` → Keycloak auth URL → `/notes` (the callback was replaced).
- **Back** loads Keycloak's auth URL again. With the SSO cookie, Keycloak redirects at once to
  `/auth/callback?state=<the used state>&code=<a new code>`.
- The callback fails (oidc-client-ts: the state is no longer in storage), so `completeSignIn`
  resolves `/` with `failed`. The restore queued behind it then finds alice still stored and
  yields `sessionRestored`, so the state becomes `signedIn`, and the screen navigates (replace) to `/`.
- **Seen:** the tab lands on **Home (`/`), signed in as alice, with no error.** A MutationObserver
  never saw "Signing in didn't work" in the DOM during it. One more **Back** goes to the /notes
  page before the sign-in.
- So the risk (an error on Back) did not show, but Back goes to Home instead of to the page before
  signing in, and Keycloak issues a code that is never used. That no error shows depends on the
  restore settling before React paints the failure (both are microtask-fast with sessionStorage).

Not redesigned; options for the orchestrator are in the report.

## Back from Keycloak's login page

- In a person's Chrome (Claude in Chrome), on both the dev server and `vite preview`: the page
  **was restored from the back/forward cache** (a `window` marker survived), and the header showed
  **Sign in**, enabled, no alert (deviation 7 working). `chrome-back-from-keycloak.log`,
  `chrome-dev-back-from-keycloak.jpg`, `chrome-preview-back-from-keycloak.jpg`.
- In Playwright's Chromium the page is never restored from the cache (it launches with
  `--disable-back-forward-cache`; without the flag, `notRestoredReasons` is "masked"); the page
  reloads, the restore finds nobody, and the header shows **Sign in** too. `record.log`,
  `record-back-*.log`, `03-…png`.

## Deviations

1. `apps/web/test/recovering-from-a-broken-page.test.tsx` is outside the node's "touches": it
   renders `Shell` bare, and `Shell` now reads the Session, so it needs a `SessionStateProvider`
   (with `createInMemoryIdentity()`). One wrapper, no assertion changed.
2. `renderApp` also returns `goTo(path)`: the only way to reach the restore-first order in an app
   test (identity-domain's hand-off).
3. The failure page shows a heading, "Signing in didn't work", a line pointing to Sign in, and the
   **Go to Home** link; the error message itself is shown once, as the header's alert (review 1,
   finding 5).
4. GLOSSARY: **User** moved from the Chat section into a new **Identity** section, since it is no
   longer only a Conversation participant.
5. `main.tsx` uses `globalThis.location.origin` (Biome's `useGlobalThis`), not `window.location.origin`.
6. Review 1: `Shell` signs in with `returnTo` `/` when the page is `/auth/callback`, so a retry
   from the failure page does not come back to a used callback URL.

## Review round 1

Fixed findings 1 (blocker), 2, 4, 5, 6, 7, 8 as decided by the orchestrator; 3 and 9 are plan
follow-ups. After the fixes: red runs for every behaviour (`red-runs.log`, 13/13), the app suite 3
times (`repeat-runs.log`), the real-Keycloak retry (`record-retry.log`) and failure page
(`record-failure.log`), then `pnpm fmt` and `pnpm code-check` last (`code-check.log`).

## Unverified

- The Playwright round trip (`record.mjs`) and the Back probes ran before two
  last edits: `window.location` → `globalThis.location` in `main.tsx`, and renaming `goTo`'s
  parameter in `renderApp.tsx` (lint). Both are behaviour-neutral by reasoning; the app tests and
  `code-check` ran after them.
- The main round trip (`record.mjs`) and Back probes ran before review 1's changes (the callback
  page's copy, `returnPath` in `Shell`). Steps 11–12 (`record-failure.mjs`, `record-retry.mjs`)
  and all red runs re-ran after them. The real-Keycloak retry (`record-retry.mjs`) ran before
  `authCallbackPath` moved from `routes.tsx` to `paths.ts` (same value; a lint fix); the red runs,
  the 3 repeat runs and `code-check` ran after the move.
- Back from Keycloak in a person's Chrome was checked by hand once per server, without a video.
- Step 4 was recorded from /notes without a query; the query round trip is covered only by the app
  test (in-memory identity).
