# Review 1: b5-identity-result

VERDICT: APPROVE

Reviewed the uncommitted changes against `git merge-base HEAD feat/result-ports` (`ed31eea`), along
with every new file. Judged against plan Part B Step 5, D1, R1, R3, D4, the `oidc-client-ts` Risk,
ARCHITECTURE "Ports and failures" and the adapters MUST/MUST NOT, TESTING "Failures at a port", and
the DAG row.

## Findings

No blockers and no should-fix findings. The nits below don't block approval.

1. **nit**: `packages/use-cases/identity/neverThrows.test.ts:102` and `SUMMARY.md:56`. The test
   "reports the failure itself when every port returns an error" can't show that a use-case handles
   an `err` without throwing. For `restoreSession`, `signIn` and `completeSignIn`, `whenFail` and
   `whenThrow` are the same list, and the safety net emits the same `sessionFailed` message (D4).
   - **Probe:** in a scratch copy, I replaced `restoreSession`'s `yield sessionFailed; return
     undefined` on `err` with `throw new Error(...)`. All 71 identity tests still passed.
   - **What this means:** Plan 5.7's "reports without any throw" is proven only for `signOut`, where
     the two lists differ. For the others, the event stream the User sees is identical, so nothing
     visible regresses.
   - **Fix:** reword the test name and the SUMMARY claim (for example "reports the expected failure
     event and fallback"), and list the limit under Unverified.
2. **nit**: `packages/adapters/oidc/oidcIdentity.ts:14-19`. Callback errors are classified by
   message. I checked the 3.5.0 bundle (`dist/esm/oidc-client-ts.js`), and the four listed messages
   are the exact `new Error(...)` strings at `readSigninResponseState` (`No state in response`),
   `_processSigninState` (`State does not match`, `Expected code in response`) and the state store
   (`No matching state found in storage`).
   - **An unlisted message** falls to `unavailable`, as an `err`, never a throw. I probed this by
     dropping `State does not match` from the set: the result was `unavailable`, and only its own
     test failed. That fallback is the one the Risk prescribes, and the doc comment says so.
   - **Messages that stay `unavailable`:** some other state and ID-token failures are arguably
     `rejected`: `nonce in id_token does not match…`, `authority/client_id mismatch on settings vs.
     signin state`, `invalid request_type in state`, `ID Token is missing a subject claim`.
   - **Upgrade guard:** the real-library tests (`oidcManager.test.ts`) pin only two of the four
     messages. A library upgrade that rewords `State does not match` or `Expected code in response`
     would silently move them to `unavailable`.
   - **Impact:** none today (D4: `kind` isn't used for wording). Worth a line in HANDOFF for whoever
     words messages per `kind`.
3. **nit**: `packages/adapters/oidc/oidcIdentity.ts:165`. When both `signoutRedirect` and
   `removeUser` fail, `endSession` returns only the sign-out `err`, and the stored session is
   **not** cleared, despite the port's "ALWAYS clears". `signOut` still shows the User signed out,
   and a reload would restore them.
   - This behaved the same before (`finally` rejected), so it isn't a regression. But the `detail`
     then hides the failure that matters more.
   - **Fix:** prefer `removed` when it failed (`removed.ok ? signedOut : removed`), or put both in
     `detail`.
4. **nit**: `packages/adapters/oidc/oidcIdentity.ts:37` (local `const refused`) and its prose at
   lines 32 and 103. **Refused** is a glossary term for a Message, and R3 chose `rejected` to avoid
   it. Renaming the variable to `rejected` would keep the code clear of the term. The plan's own D1
   prose says "refused the code", so this is cosmetic.

## Checked and sound

- **Check command:** `timeout 300 pnpm code-check` (unpiped, in the worktree) exited **0**. Biome
  and no-infos printed no diagnostics, and dependency-cruiser printed "no dependency violations
  found (204 modules, 492 dependencies cruised)". Tests: use-cases 237, adapters 140, app-web 46,
  matching SUMMARY.
- **Port (5.1):**
  - All four methods return `Promise<Result<…, IdentityError>>`.
  - `IdentityError` matches D1 (`unavailable`/`rejected`/`unreadable`, each with `detail`). No kind
    is called `refused` (R3).
  - `IdentityError` is exported from `packages/use-cases/index.ts`.
  - Doc comments describe `ok`/`err`, and a rejection only for a bug.
- **`toSignedInUser` (5.2):** returns `unreadable`, and its test was updated.
- **`oidcIdentity` (5.3):**
  - `attempt()` calls `call()` inside `try`, so a synchronous throw is caught. Red test re-run
    confirmed.
  - `endSession` always runs `removeUser`, after a failed or throwing `signoutRedirect`. My red
    reproduction: an early return fails 2 tests.
  - `handled.result` memoises `finishSignIn`'s `Result` promise. That promise can't reject:
    `attempt` catches, and `toSignedInUser` uses `safeParse`. A second call for the same URL gets
    the same `err` without asking again (tested: "asking once").
  - `ErrorResponse` comes from the same package the manager uses, so `instanceof` holds. Token
    endpoint refusals (`invalid_grant`) arrive as `ErrorResponse`.
- **In-memory adapter (5.4):**
  - `failing` returns `unavailable`, and a missing callback returns `rejected`. My red reproduction
    of the kind change fails 1 test.
  - `endSession` clears before it returns `err`.
  - `redirectToSignIn` returns `ok()` on `comeBack`.
- **No adapter `throw` outside tests in the identity files.** The `throw`s left under
  `packages/adapters` are b4's (http, storage, shared) and b6's (scriptedAssistant).
- **`oidc/testManager.ts`:**
  - It isn't shipped. `package.json` `exports` is only `./index.ts`, and `index.ts` doesn't
    re-export it.
  - It has no `throw` statement, only `Promise.reject`, which a `JsThrowStatement` plugin doesn't
    match. So b7's override (which excludes only `**/*.test.ts` and named files) lints it and
    passes. The one synchronous-throw override lives in `oidcIdentityErrors.test.ts`, which is
    excluded.
  - HANDOFF tells b7 this.
- **Fakes (5.5):** `failing` returns `err`, no callback returns `rejected`, `throwingIdentity` is
  unchanged as the bug stand-in, and the inline `signIn` fake resolves `ok()`.
- **Use-cases (5.6):**
  - `restoreSession`, `signIn` and `completeSignIn` yield `sessionFailed` with
    `unexpectedSessionFailure` on `err`, and return `undefined`, `undefined` and `homePath`.
  - `signOut` yields `signedOut`, then calls `endSession`, then yields `signOutIncomplete` on `err`,
    and returns `ended.ok`. Under a throw the sequence is `signedOut` then `sessionFailed`, returning
    `false` (`neverThrows` `whenThrow`, and drive section 3).
  - My red reproduction of swapping the order fails 2 tests, one of them the new "before the
    provider answers" test.
  - All four stay wrapped in `reportingSessionFailures`.
  - The app runs every identity use-case through one serial queue, so the earlier `signedOut` can't
    race a restore.
- **`sessionReducer` claim confirmed:** `packages/use-cases/identity/sessionReducer.ts` maps
  `signedOut` and `signOutIncomplete` to `signedOutState`, with `error: undefined`.
  `apps/web/test/signing-in.test.tsx:204-219` pins "Sign in, with no error". The DAG's "says it was
  incomplete" can't be observed in the UI. That was escalated; I'm not blocking on it.
- **Red tests:** I reproduced three entries in a scratch copy (since deleted), with matching
  failures:
  - "signOut yields signedOut before endSession" (2 failed);
  - "OIDC endSession: removes the User even when sign-out fails" (2 failed);
  - "in-memory: no callback answers rejected" (1 failed).
- **Manual steps:**
  - Step 2 (`drive.mjs`): I ran it, and every line printed `OK` with `exit=0`, matching the
    **Expect**.
  - Steps 3 and 4: the counts (71, and 43 + 19 = 62) match my runs.
  - Steps 5–8: scripted, and `record.log` shows four `OK` lines.
  - I didn't rerun them against Keycloak.
- **Screenshots 01–04:** I opened all four, and each matches its **Expect**:
  - 01 shows Sign in;
  - 02 and 03 show alice with Sign out;
  - 04 shows Sign in, with no alert.
- **SUMMARY:** its claims are backed by `code-check.log` (exit 0), `red-tests.md`,
  `repeat-runs.log`, `drive.log` and `record.log`. The one overstatement is nit 1.
- **Scope:** only files inside the node's globs changed, and `apps/web` is untouched. The
  `index.ts` change is the single identity export line.
