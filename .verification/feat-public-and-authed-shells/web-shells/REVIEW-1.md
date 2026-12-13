# Review 1: web-shells

VERDICT: APPROVE

## Criteria (each check run by me)

- A7 PASS: `opening-signed-in-pages.test.tsx` "asks the User to sign in…" passes. I read it against the check: the heading, the text, no Notes heading, `main`'s "Sign in" records `["/notes?x=1"]`, the prompt stays with a disabled "Signing in…", the Account shows a disabled "Signing in…", and after `comeBack()` the prompt is enabled.
- A8 PASS: the held Manifest shows `status` "Loading…" and no Primary nav. After `release()` the Notes heading and nav show. I made it go red myself (see below).
- A9 PASS: the links are exactly `["Home","Assistant","About"]`, and `/notes` (reached with `goTo`) shows Not found.
- A10 PASS: `/` and `/about` with a held Manifest show their headings and Home and About only, and the Section links appear after release. With `failing: "unavailable"`, `/` shows Home and About and no alert.
- A11 PASS: both messages are correct, and after `succeed()` + "Try again" the page shows with `calls` 2 (manual step 5 run: 4 passed).
- A12 PASS: after Sign out, "Sign in to continue" shows, the links are Home and About, and `calls` stays 1.
- A13 PASS: the Account shows "alice", then "Alice Liddell". I made it go red myself.
- A14 PASS: `pnpm --filter @nanite/app-web test` gives 10 files and 61 tests passed (inside my `pnpm code-check`). `git diff main -- apps/web/test`: the existing tests change only in renderApp (signed-in default, `manifest`), the broken-page test (PublicShell and ManifestStateProvider), the navigation test (one wait for the Manifest link), and signing-in (`manifest.calls` 1 plus the new A18 test). Every change is for sign-in, the Manifest or the renamed shell.
- A18 PASS: the `identity.calls` line `["handleSignInCallback","storedUser"]` is unchanged and passes, with `manifest.calls` 1. The second test passes with `calls` 2 (manual step 7 run: 2 passed). It holds `handleSignInCallback`. I judge that acceptable; see Deviation 4 below.
- A20 PASS: `.env.example` names both variables with their defaults, the CORS note, and that `pnpm dev` needs the API. Plain `git check-ignore apps/web/.env.example` prints nothing and exits 1.
- A21 PASS: `loading-a-page.test.tsx` gives 2 passed (manual step 8 run). The nav and `main`'s status "Loading…" both show, for PublicShell and for AuthedShell once loaded.
- A15/A24 code: present and correct.
  - `loadEnv(mode, appDir, "")` with the default `http://localhost:8787`. The same proxy is in `server` and `preview`, with `changeOrigin` and a rewrite that strips `/api`.
  - `config.ts` uses `VITE_API_BASE_URL || "/api"`, and `vite-env.d.ts` types it.
  - `main.tsx` builds one `signInManager` and shares it between `createOidcIdentity` and `createOidcAccessToken`.
  - The real stack was not run (out of scope).

Full check: `timeout 900 pnpm code-check` in the worktree exits 0, with no warnings. Test counts: lib 6, components 34, use-cases 268, adapters 164, widgets 41, features 71, app-web 61.

## Findings

None at blocker or should-fix level.

- **nit** `apps/web/src/state/ManifestStateProvider.tsx:105-117`: the same User is reloaded only if a render commits while the ID is `undefined` (Deviation 4).
  - My probe (scratch copy) used an instant, unheld callback for alice while alice was signed in. It ends with `manifest.calls` 1, the page correct and the links shown. So when the batch happens, the only effect is that the same User keeps their existing Manifest. Nothing breaks, and no other User's data shows.
  - In the real app `completeSignIn` yields `signInCompleting` and then awaits the OIDC token exchange, which is a network round trip. So `completing` always renders and the guard clears.
  - The trigger is timing-dependent, but the plan prescribed the ID-ref design. I accept the held test, and the HANDOFF note covers it.
- **nit** `apps/web/src/shell/SignInPrompt.tsx:29`: the prompt's heading is a styled Chakra `Heading` (bold, xl), but every other screen's `<h1>` is unstyled. In `01-sign-in-prompt.png` the prompt heading looks different from "Home" in `06-home-manifest-failed.png`. This is already in HANDOFF; it only matters for visual consistency.
- **nit**, plan-level and not this node's to fix: `LoadingScreen` has no header, and loads run on one serial queue with no timeout. If a Manifest `fetch` never settles (a blackholed API), the User sees "Loading…" with no Sign out and no Try again. Every later load for that page, a Try again included, waits behind the stalled one. This is worth a Follow-up (a fetch timeout in the adapter) and does not block this node.

## Deviations judged

1. `ShellLayout.tsx`, `ScreenFrame.tsx` and `returnPath.ts` are extra files. They are a sound factoring: `returnPath` is shared by the header and the prompt, and Biome forbids non-component exports from component modules. The merged ARCHITECTURE text ("one or more shells in `src/shell/`") still holds. OK.
2. The A18 second test lives in `signing-in.test.tsx`. That is fine: it sits next to the callback test it complements.
3. The new `loading-a-page.test.tsx` for A21 is needed, because the real lazy Notes screen loads too fast to see its fallback. It uses the real shells and providers, with fakes only at the edge. OK.
4. The held callback: accepted, see the first nit. I also probed the provider's design:
   - Alice to bob through an instant callback: bob's Manifest loads (`calls` 2), the Account shows "bob", and "alice" never leaks.
   - Alice's Manifest still held when the bob callback lands: bob's page and name show after release.
   - Sign out while the load is held: the late answer is ignored, the links stay Home and About, and `calls` stays 1.
   - StrictMode: the A18 first test (under StrictMode via `renderApp`) holds `calls` at 1, so there is no double load. No load is lost, because the effect has no cleanup to cancel it.
5. `check-ignore -v` showing the negation rule is correct Git behaviour, and the plain form gives exit 1.
6. The proxy key `"/api/"`: `apiRoot()` strips trailing slashes from the base URL, and the adapter appends `/v0/manifest`. So the default always requests `/api/v0/manifest`, which the key matches. A bare `/api` is never requested by any client, and the slash keeps `/apiary`-style paths out of the proxy. A production build inlines `` `/api` `` (I checked with `vite build` in a scratch copy).

## Checked and found sound

- The AuthedShell state table matches the plan row for row, and both switches are exhaustive (`satisfies never`):
  - `checking` and `completing` show the loading screen.
  - `signedOut`, `redirecting` and `failed` show PublicShell around the prompt.
  - `idle` and `loading` show the loading screen.
  - `failed` shows ShellLayout with the alert and Try again.
  - `loaded` without the Section shows Not found; `loaded` with it shows ScreenFrame (PageErrorBoundary + Suspense).
- Probe: `/notes/abc` signed out shows the prompt.
- Probe: the Account's Sign in on `/assistant` also disables the prompt's button and records `/assistant`.
- `ManifestStateProvider` sits under the Session with no `key`, and its state is masked by User ID. A `forget` plus a ticket bump on `undefined` makes stale results unreachable.
- No file in features, widgets, packages or services changed in this node. The `NavigationContract` and `AccountContract` usages are unchanged.
- Only routes, shells and screens add `wouter` imports; the `App.tsx` and `main.tsx` imports predate this node. State providers do not import it.
- There is no `vi.mock`, `spyOn` or test ID anywhere under `apps/web`.
- Red tests: I reproduced three in a scratch copy, and each failed for the right reason. Restores were checked with `cmp`.
  - A8: a `loading` Manifest renders the page. Result: "expected document not to contain element, found <nav".
  - A18: the guard keeps the last ID through `undefined`. Result: "expected 1 to be 2".
  - A13: the Account name comes from the Session only. Result: "names the User as the Manifest does" fails.
- Manual steps run by me: step 5 (4 passed), step 7 (2 passed), step 8 (2 passed), step 9 (`proxy-check.sh` with `VITE_PORT=5182`, output as described: `/v0/manifest`, host `localhost:18787`, Bearer passed through, then `200`; both ports free afterwards) and step 11 (exit 1). Every Expect matched.
- Screenshots: I opened all six.
  - The header is unchanged in all of them: links on the left; Account name and button on the right with the bottom border.
  - `03-loading-screen.png` is a full page with a centred "Loading…" and no header.
  - 01 and 02 show the prompt with the disabled "Signing in…" in both places.
  - 04 shows the alert with Try again and Sign out reachable.
  - 05 shows "Alice Liddell" with all four links.
  - 06 shows Home and About only, with no alert.
- Evidence scripts contain no absolute paths outside the repo. HANDOFF covers what the docs and the orchestrator need.
- The implementer's report lists its remaining gaps as Unverified: the real stack (A15/A24) and the stale-load ticket never going red on its own. I confirmed the build inlining of `/api` myself.
- No processes are left running, and my scratch copy is deleted.
