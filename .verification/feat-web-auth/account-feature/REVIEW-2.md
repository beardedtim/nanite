# Review 2: account-feature

VERDICT: APPROVE

All five findings from round 1 are fixed. The new fallbacks are sound and their tests go red when the
fallbacks break. `code-check` passes. The one new finding is a nit.

## Round-1 findings

1. **should-fix, step 1 of `MANUAL_TEST_STEPS.md` (names never printed): resolved.** The step now
   runs `timeout 300 pnpm --filter @nanite/features test --reporter=verbose`. I ran it as written
   in a scratch copy:
   - It exited 0 with `Test Files  7 passed (7)` and `Tests  71 passed (71)`.
   - It printed exactly 11 lines starting `✓ |chromium| account/account.test.tsx > Account >`, with
     the names the step gives.

   **The implementer's `--` claim holds.** `pnpm --filter @nanite/features test -- --reporter=verbose`
   runs `vitest run -- --reporter=verbose`. That prints no test names (0 lines matching
   `account/account`), though it still exits 0. The step's warning not to add `--` is correct and
   needed.
2. **should-fix, `HANDOFF.md` header height: resolved.** The note now says the plain flex row does
   **not** keep its height, and quotes the 49px and 61px measurements. It gives two ways to reserve
   the height: a `minH` on the header row, or vertical padding on `Navigation` only. It also asks
   `web-wiring` to check this with screenshots in `checking` and `signedOut`.
3. **nit, empty alert and empty name: resolved.**
   - The contract's doc comments now promise that `error` is set and not empty while `failed`, and
     `userName` while `signedIn`.
   - `Account.tsx:53` and `:65` fall back to "Signed in" and to "Signing in didn't work. Try
     again." They use `||`, so an empty string falls back too, not only `undefined`.
   - Four new tests (`account.test.tsx:109-133`) cover `undefined` and `""` for each value. They
     query by role (`alert`, `group` "Account") and by visible text.
   - `HANDOFF.md` tells `web-wiring` to keep the promise. `SUMMARY.md` records this as deviation 3.
   - I accept the deviation. It changes nothing for a parent that keeps the contract, and it turns
     a silent alert into one that is announced with text.
4. **nit, "landmark" in `SUMMARY.md`: resolved.** It now says "one named group".
5. **nit, step 3's `git status`: resolved.** It now uses `--untracked-files=all` and expects four
   lines. I checked the worktree: exactly those four lines.

## New findings

### nit

6. **`Account.tsx:9`: the domain's message is copied into the feature.** `fallbackError` repeats
   the domain's fixed message, "Signing in didn't work. Try again.", as a string literal. Features
   may import only types from use-cases, so it can't be shared, and a duplicate here is acceptable.
   Failure scenario: if `identity-domain` rewords its message, the fallback keeps the old wording.
   Users would see two different sentences for the same failure, but only when a parent has already
   broken the contract. No change needed. Optionally, note the coupling in the comment above
   `fallbackError`.

## What I checked this round

- **Red tests for the new tests:** I planted these in a scratch copy, then restored the file
  (`cmp`-identical):
  - `error || fallbackError` changed to `error ?? fallbackError` fails only "still says what went
    wrong when the error is \"\"".
  - Dropping the name fallback fails both "still says the User is signed in…" cases.

  `red-tests.md` has matching entries (4 new, exit 1 each).
- **Manual steps 2–3:** re-run as written. `Tests  6 passed (6)` and six PNGs; after cleanup only
  the three source files remain. The fallbacks don't change any of the six screenshots: each status
  there passes real values, and the code for them is unchanged.
- **Scope and architecture:** unchanged from round 1 and still sound. The same files are touched,
  nothing new is imported, and the context contract follows ARCHITECTURE.md.
- **Evidence:** `SUMMARY.md` now reports 71 tests, matching both my run and `code-check.log`.
- **Check command:** `timeout 300 pnpm code-check` in the worktree exited **0**. Prettier reported
  every file formatted, and Biome checked 212 files with no diagnostics. Types passed, and every
  suite passed (features: 71 tests). It printed no warnings or errors.
- **Cleanup:** I deleted the scratch copy, and none of my processes are still running.
