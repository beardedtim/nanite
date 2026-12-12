# Review 2: web-wiring

VERDICT: APPROVE

I ran `timeout 300 pnpm code-check` myself in the worktree, after the round 2 changes. It exited
**0** and printed no warnings or diagnostics. Every package passed: app-web had 8 files and 44 tests.

## Earlier findings

1. **blocker, the retry from the failed callback page: resolved.**
   - `Shell.tsx` has a new `returnPath(location, search)` that returns `/` when `location` is
     `authCallbackPath`.
   - The new test "comes back to Home when the User signs in again from the failed callback page"
     asserts `redirects` is `["/"]`. Red #12 reproduced: with the branch removed, it fails
     `expected [ Array(1) ] to deeply equal [ '/' ]`.
   - On the real Keycloak, `record-retry.log` and `16-…png` show the tab landing on `/` as `alice`.
   - Manual step 12 was added.
   - One edge case is left, nit 10 below.
2. **should-fix, no test for deviation 8: resolved.** The new test "goes Home, still signed in,
   when a used callback is opened again" checks the Home h1, `url()` `/`, and `alice` in the header.
   Red #13 reproduced: when `signedIn` also requires `returnTo !== "/"`, the Home heading is never
   found.
3. **should-fix, the failure flash depends on timing: not fixed, by orchestrator decision.** It
   stays a plan follow-up. The code is unchanged, so my round 1 analysis still holds: the
   navigation to Home is deterministic, and the flash only shows if the restore is slow.
4. **should-fix, the database was recreated: resolved.** Setup now starts `database` with
   `up -d --wait` only, and recreates `keycloak` on its own. It says "Never force-recreate
   `database`", and that the Keycloak step can be skipped when the orchestrator already recreated
   it.
5. **nit, the failure shown three times: resolved.**
   - The page is now the h1, then "Use Sign in at the top of the page to try again.", then
     **Go to Home**.
   - The error message appears only once, as the header's alert (`15-…png` re-shot).
6. **nit, an unscoped alert locator: resolved.** `signing-in.test.tsx:112-116` now scopes the
   locator to the Account group.
7. **nit, manual steps 4 and 10: resolved.**
   - Step 4 says "Signing in…" "may flash".
   - Step 10 now has an Expect after the reload: `alice` and **Sign out**.
8. **nit, the SUMMARY header-height claim: resolved.** The claim now covers only the three states
   `record.log` measures, and names the log lines.
9. **nit, narrow viewports: moved to the plan's follow-ups, by orchestrator decision.**

## New changes

- **`apps/web/src/paths.ts` (outside the touch list).**
  - It is app-internal and holds a single constant, `authCallbackPath`.
  - `routes.tsx` and `Shell.tsx` import it, so the route and the shell's check cannot drift apart.
  - It is allowed by ARCHITECTURE: routes and shell are in the same app, and the file imports
    nothing.
  - SUMMARY records it.
  - Accepted.
- The `routes.tsx` comment was shortened. The route is still not lazy.

## New findings (nits only)

10. **nit: `Shell.tsx` `returnPath` compares strings, while wouter's route also matches a trailing
    slash.**
    - My probe rendered `/auth/callback/?code=a&state=b`. It showed the failure page, and **Sign
      in** sent `returnTo` `"/auth/callback/?code=a&state=b"`, so round 1's stuck loop can still
      happen on that URL.
    - Only a hand-typed URL reaches it: Keycloak's redirect URI is exact, with no slash.
    - Fix: decide with wouter's matcher, `useRoute(authCallbackPath)`, instead of `===`.
11. **nit: manual step 12 says "sign in as `alice` / `alice`", but Keycloak may not ask.**
    - In step 10, the app signed out while Keycloak was down. Its Keycloak SSO session from step 9
      therefore lives on, as ADR 0003 says.
    - `stop`/`start` keeps the container's data, so after **Sign in** Keycloak may redirect straight
      back with no password page.
    - `record-retry.mjs` used a fresh browser context, so it always saw the password page.
    - The outcome the step expects (Home, signed in as `alice`) holds either way. Word it as "sign
      in as `alice` / `alice` if Keycloak asks".
12. **nit:** SUMMARY's Deviations list runs 1, 2, 3, 6, 4, 5.

## Checked and sound

- I reproduced red #12 and #13, after round 1's #3, #5 and #11.
- `repeat-runs.log` and my own `code-check` agree: 44 tests, and `signing-in.test.tsx` has 11.
- MANUAL_TEST_STEPS step 1's counts match.
- I opened `15-callback-failed.png` and `16-signed-in-again-from-failed-callback.png`.
  - The header border sits at 49px in both.
  - The copy matches the code.
- SUMMARY's "Unverified" section states which recordings ran before which edits.
- Port 5173 was free when I finished. I deleted the scratch probe copy. The only file I changed in
  the worktree is this one.
