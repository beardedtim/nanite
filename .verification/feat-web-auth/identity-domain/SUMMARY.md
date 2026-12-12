# Summary: identity-domain

## Files changed

New, in `packages/use-cases/identity/`:

- `user.ts` (`SignedInUser`), `ports.ts` (`Identity`, `IdentityPorts`), `events.ts` (`IdentityEvent`)
- `safeReturnTo.ts` (`safeReturnTo`, `homePath`)
- `reportingSessionFailures.ts` (`reportingSessionFailures`, `unexpectedSessionFailure`)
- `restoreSession.ts`, `signIn.ts` (`SignInInput`), `completeSignIn.ts`, `signOut.ts`
- `sessionReducer.ts` (`sessionReducer`, `SessionState`, `SessionStatus`, `initialSessionState`)
- `testPorts.ts` (`aSignedInUser`, `fakeIdentity`, `throwingIdentity`; not exported)
- tests: `safeReturnTo.test.ts`, `sessionReducer.test.ts`, `restoreSession.test.ts`,
  `signIn.test.ts`, `completeSignIn.test.ts`, `signOut.test.ts`, `neverThrows.test.ts`

New, in `packages/adapters/memory/`: `inMemoryIdentity.ts` (`createInMemoryIdentity`,
`InMemoryIdentity`, `InMemoryIdentityOptions`, `IdentityMethod`), `inMemoryIdentity.test.ts`.

Changed: `packages/use-cases/index.ts`, `packages/adapters/index.ts` (exports only).

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| `@nanite/use-cases` tests pass: 133 → 195 tests, 16 → 23 files | `code-check.log`; baseline `../00-baseline.log` |
| `@nanite/adapters` tests pass: 67 → 83 tests, 7 → 8 files | `code-check.log`; baseline `../00-baseline.log` |
| The real use-cases on `createInMemoryIdentity` give the expected events and states for restore, sign-in, callback (both orders, and a restore during a held callback), sign-out (also with a failing `endSession`), an unsafe `returnTo`, a failed callback, and a failed callback followed by a restore (stays `failed`) | `drive.log` (from `drive.mjs`) |
| Every new behaviour's test went red once and the file was restored byte-identical | `red-tests.md`, `red-runs.log` |
| The holding/release suite and the use-case suites pass 5 runs in a row | `repeat-runs.log` |
| `pnpm fmt` then `pnpm code-check` exit 0 with no diagnostics | `code-check.log` |

## Decisions and deviations

1. **One fixed failure message.** Every `sessionFailed` carries `unexpectedSessionFailure`, the
   plan's "Signing in didn't work. Try again.", including a stored session that cannot be read. The
   use-cases have no `catch` of their own: `reportingSessionFailures` reports a port's rejection
   exactly as it would (an inner `catch` in `restoreSession` was shown redundant by a red run that
   stayed green; see `red-tests.md`).
2. **`signOutIncomplete` leaves the state `signedOut` with no error** (handed-off decision). The
   stored session is cleared by contract, so the User is signed out of the app; only the provider's
   session may live on.
3. **`signOut` awaits `endSession` before yielding `signedOut`**, so `signedOut` always means the
   stored session is cleared. The plan's table gives the order of events but not this; the port's
   "clears first, then rejects" contract makes it safe.
4. **`sessionRestored` sets `signedIn` from any status**, so restore-after-callback stays signed in.
   **`noSessionFound` only ends `checking`** (review 1 blocker): from any other status it is
   ignored. This widens the plan's "ignored while `completing`" rule, so a restore after a failed
   callback keeps the error instead of wiping it.
5. **Return values**: `restoreSession` → the User or `undefined`; `signIn` → `undefined` (nothing
   should wait on it); `completeSignIn` → the checked path, `"/"` on failure; `signOut` → whether the
   provider ended its session.
6. **`safeReturnTo` treats `\p{Cc}` as control characters** (C0, DEL and C1), a reading of the plan's
   "no control characters".
7. **`createInMemoryIdentity` returns the port plus test hooks** (`calls`, `redirects`,
   `currentUser`, `release`) and takes `holding`, so `web-wiring` can control timing (hand-off
   request). Its options are named `user`, `callback`, `failing`, `holding`. It does not use zod:
   it takes typed values from tests only.
8. `homePath` and `IdentityPorts` are small additions beyond the plan's names, exported for
   `web-wiring`.

## Review round 1

- Blocker fixed: the `noSessionFound` rule above, with reducer tests (both new rule checks went red
  against the old rule and the always-ignore bug; `red-runs.log`, "Review round 1 changes"), a drive
  scenario and a manual-step Expect.
- HANDOFF: the "whichever runs first" note is rewritten (`holding` cannot reorder the queue; how an
  app test reaches each order), and `signOut` gets the same do-not-await warning as `signIn`.
- One message for restore failures, and a restore failure after a successful callback dropping the
  User: moved to the plan's follow-ups by the orchestrator; no change.

## Unverified

None. (The OIDC adapter's real behaviour, which this port must fit, belongs to `oidc-adapter`.)
