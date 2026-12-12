# Review 1: web-wiring

VERDICT: CHANGES REQUESTED

`timeout 300 pnpm code-check` in the worktree (run by the reviewer, unpiped): **exit 0**. No warnings or
diagnostics. app-web: 8 files, 42 tests passed.

## Findings

### blocker

1. **Retrying sign-in from the failed callback page leaves the User stuck on "Signing in…" at the
   old callback URL.** `apps/web/src/shell/Shell.tsx:63` passes the current location as `returnTo`,
   with no exception for `/auth/callback`. On the failure page (`AuthCallbackScreen.tsx:36-46`), the
   header offers **Sign in**, and the page says "Try again", so that is the obvious next click.
   - Probe A: render `/auth/callback?code=one-time&state=s1` with a refused callback, then click
     header **Sign in**. `identity.redirects` is `["/auth/callback?code=one-time&state=s1"]`.
   - Probe B: the next callback answers `returnTo` = that URL. The header shows `alice`, but
     `url()` is `/auth/callback?code=one-time&state=s1` and `<main>` still shows "Signing in…" 1.5 s
     later. `navigate(returnTo, { replace: true })` keeps the same `AuthCallbackScreen` instance, so
     the `started` ref is already true, `returnTo` and `signedIn` don't change, and nothing runs
     again.
   - Real scenario: Keycloak sends back `?error=…&state=…` (or a callback URL is reloaded), the User
     clicks **Sign in**, signs in, and is stuck on "Signing in…" with the old `code`/`state` back in
     the address bar and history. Only a reload gets them out (the callback fails, then the restore
     sends them Home).
   - Fix: in `Shell`, sign in with `returnTo` = `/` when `location` is `/auth/callback`. Another
     option is to have the screen refuse a `returnTo` that is the callback route. Add an app test:
     "Sign in from the failed callback page comes back to Home". Add a manual step after step 11:
     click **Sign in** on the failure page, sign in, and land on `/` signed in.

### should-fix

2. **No app test pins the accepted deviation 8 behaviour.** A used callback with a stored User
   should end on Home, signed in. `signing-in.test.tsx` has no case for it, and no row of
   `red-tests.md` covers it. Manual step 5's Expect depends on it. Probe C shows it is a three-line
   test: `createInMemoryIdentity({ user: alice })`, render the callback path, expect the "Home" h1,
   `url()` is `/`, and `alice` in the header. Without it, a change such as "show the failure as soon
   as `completeSignIn` resolves" would break manual step 5 with every test still green.
3. **The callback screen goes Home deterministically, but whether the failure flashes first depends
   on timing** (`AuthCallbackScreen.tsx:28-46`). This answers the brief's question:
   - The screen reacts to a later `signedIn` deterministically. The navigate effect depends on
     `[signedIn, returnTo]`, so whichever settles last, the screen navigates to `/` with replace.
   - **The failure can flash.** Between `sessionFailed` (plus `setReturnTo("/")`) and the restore's
     `sessionRestored`, the state is `failed` with a `returnTo`. In that window the screen renders
     "Signing in didn't work", and the header shows its alert.
   - Probe D: `holding: ["storedUser"]` makes the window visible. The failure heading shows, then
     after `release` the tab goes Home.
   - With the real adapter, `storedUser` is microtask-only (sessionStorage). The restore therefore
     lands before React's scheduled render, which is why 4 real runs saw no flash.
   - Deviation 8 accepted this, and the plan's Follow-ups already list it, so this does not block
     approval. Keep it on the follow-up list as stated there: "when a callback fails but a User is
     still stored, go home quietly."
4. **Manual setup step 2 recreates the database container.**
   `docker compose … up -d --force-recreate --wait keycloak database` force-recreates `database`.
   The DAG's shared-resources rule says nobody touches `database` except to start it, and the brief
   says the orchestrator owns recreating Keycloak (deviation 5: from the main checkout). The
   volume keeps the data, but the step still breaks the rule. Use
   `docker compose -f services/api/compose.yaml up -d --wait database` and keep `--force-recreate`
   for `keycloak` only, or say "skip if the orchestrator already recreated it from the main
   checkout".

### nit

5. `AuthCallbackScreen.tsx:39-40` and the header together show the same failure three times: an h1
   "Signing in didn't work", a paragraph "Signing in didn't work. Try again.", and the header alert
   with that text (`15-callback-failed.png`). Use the h1 plus the link, or a body line that adds
   something, such as "Go to Home, or Sign in to try again".
6. `signing-in.test.tsx:112` asserts with `screen.getByRole("alert")` on the failure page. It passes
   only because the screen itself has no alert, so the match is the header's. Scope it to
   `account.getByRole("alert")`, as line 123 does. Otherwise, giving the screen a `role="alert"`
   later would make the locator ambiguous.
7. MANUAL_TEST_STEPS step 4: "Signing in…" shows briefly on /auth/callback, often too briefly to see.
   Phrase it as "may flash" so a tester does not fail the step for missing it. Step 10 gives no
   Expect after the reload. Add "after the reload the header still shows `alice` and **Sign out**"
   (`13-…png`), so the tester knows Sign out is there to click.
8. SUMMARY's header-height claim cites `record.log` for all four states. The log has heights only
   for signed out, the callback, and signed in. The error-alert state is supported only by
   `15-callback-failed.png`, which does show the border at the same 49px.
9. Narrow viewports are not checked. The header row holds the nav, the error alert and the button
   (`flexShrink="0"`), which is about 600px at least. Below that it overflows. This is outside the
   plan's scope; mention it as a follow-up if wanted.

## Checked and sound

- **Architecture.**
  - `SessionStateProvider.tsx` and `sessionStoreContext.ts` import no wouter.
  - wouter is imported only in `routes.tsx`, `Shell.tsx` and screens, plus `main.tsx`'s existing
    `useBrowserLocation`.
  - `Shell` provides `AccountContext` from the store (`userName` from `state.user?.name`, `error`
    from `state.error`).
  - Adapters reach only `App` and then the state provider. Shell and screens import no adapter.
  - `main.tsx` uses `createOidcIdentity(createOidcManager(…))` at module scope, with no
    `oidc-client-ts` import.
  - `useSessionStore` throws without a provider.
- **Serial queue** (`SessionStateProvider.tsx`).
  - All four use-cases go through one `createSerialQueue()`.
  - `signIn` and `signOut` are `void run(…)`: nothing awaits them.
  - Only `completeSignIn` returns its promise, as §5 asks.
  - Restore and callback cannot interleave.
  - The restore-on-mount and callback effects are ref-guarded for StrictMode. The test asserts
    `calls` is exactly `["handleSignInCallback", "storedUser"]`, and removing the screen's guard
    makes it red (reproduced).
- **AuthCallbackScreen.** Success navigates with `{ replace: true }`, and the history is
  `["/notes?x=1"]`. "Signing in…" is `role="status"`. Failure is read from state, not from the
  resolved path, and shows the error and a **Go to Home** link. An unsafe `returnTo` goes to `/`.
  The route is not lazy, so on a page load the callback is queued before the restore.
- **Tests** against TESTING.md. They go through `renderApp` with `createInMemoryIdentity` (an
  edge-only fake). They assert on roles and names, the URL and history, and what reached the port
  (`redirects`, `calls`, `currentUser()`). They use no fake contracts, no spies and no test IDs.
  Every row of the plan's `signing-in.test.tsx` row is covered, including both orders. `goTo` is
  needed for the restore-first order, so it is justified.
- **`recovering-from-a-broken-page.test.tsx` deviation.** It is justified: `Shell` now reads the
  Session, and the test wraps the real `SessionStateProvider` with an in-memory identity, changing
  no assertion. It stays honest and keeps later nodes possible.
- **red-tests.md spot-check.** I reproduced #3 (no `replace`: history has 2 entries), #5 (ref guard
  removed: 3 calls) and #11 (`sessionFailed` on an incomplete sign-out: alert found). All three went
  red as recorded.
- **Header layout.** I opened 01, 04, 05, 06, 14, 15 and the Chrome Back JPG. The bottom border sits
  at 49px whether Account renders nothing, **Sign in**, `alice` + **Sign out**, or the alert, so the
  header does not jump. The border runs the full width.
- **GLOSSARY.**
  - The new Identity section follows the format.
  - **User** is widened.
  - **Session** is the sign-in Session only. Its Avoid list says "never a **Conversation**", and
    Conversation's Avoid list already has "session".
  - **Sign in** and **Sign out** are bolded where used.
- **ADR 0003.**
  - Its title and format match 0001/0002 (a paragraph, Considered Options, Consequences).
  - The rejected options cover the password grant, `keycloak-js` and BFF, plus memory-only and
    localStorage.
  - The consequences are the ones in plan §7: a duplicated tab, a new tab signing in through SSO,
    and expiry going unnoticed. It adds the expired-at-load case and sign-out with Keycloak down.
  - It records the PKCE request in localStorage (resolves the `oidc-adapter` follow-up).
- **MANUAL_TEST_STEPS.**
  - Port 5173 throughout.
  - The steps follow deviations 3, 6 and 7, and step 5 follows deviation 8.
  - Copy matches the code: "Sign in", "Signing in…", "Sign out", "Signing in didn't work. Try
    again.", "Go to Home".
  - The step 8 body matches `services/api/src/v0/routes.ts`.
  - Step 1's counts match my run (8 files, 42 tests).
  - The steps are runnable as written, apart from findings 4 and 7.
- **HANDOFF.md.** It has the risk-note result and the localStorage PKCE note. No later node depends
  on `web-wiring`.

Port 5173 was free when I finished. The scratch probe copy was deleted, and the worktree is
unchanged except for this file.
