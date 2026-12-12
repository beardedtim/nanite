# Review 1: identity-domain

VERDICT: CHANGES REQUESTED

## Findings

### blocker: a failed callback's error is wiped by the restore that runs after it

`packages/use-cases/identity/sessionReducer.ts:53-54`

`noSessionFound` is ignored only while `completing`. From any other status it gives `signedOutState`,
including from `failed`. The orchestrator expects the callback to be queued before `restoreSession`
on a page load at `/auth/callback`. When the callback fails in that order:

1. `completeSignIn` yields `signInCompleting`, then `sessionFailed`. The state is `failed`, with the
   error.
2. `restoreSession` then runs on the same serial queue. Nothing is stored, so it yields
   `noSessionFound`, and the state becomes `{ status: "signedOut" }` with no error.

Proved with a probe in a scratch copy, folding the real use-cases on `fakeIdentity()` through
`sessionReducer`:

```
PROBE after callback {"status":"failed","error":"Signing in didn't work. Try again."}
PROBE after restore  {"status":"signedOut"}
```

How it fails: the User lands on `/auth/callback` with a used or bad code. The error appears for a
moment and is then replaced by a plain "Sign in". `completeSignIn` returns `/` on failure, the same
value as a successful sign-in that returns to `/`, so `AuthCallbackScreen` can only tell that it
failed from the session state, and the restore wipes that state. The plan's app test, "A failed
callback shows the error", would fail in the order the app is most likely to use, and the brief asks
for both orders to work. The drive script and the reducer tests never fold `noSessionFound` after
`sessionFailed`, so nothing catches this.

Fix: a restore that finds nothing should only end `checking`, for example
`return state.status === "checking" ? signedOutState : state;`. This covers the `completing` rule too.
I applied it in the scratch copy and all 57 identity tests still passed. Add a reducer test for
`[signInCompleting, sessionFailed, noSessionFound]` that expects `failed` with the message, and a
matching drive-script scenario and manual-step Expect.

### should-fix: the hand-off recipe for "whichever runs first" cannot produce both orders

`.verification/feat-web-auth/identity-domain/HANDOFF.md:69-73`

The recipe holds `handleSignInCallback` for one run and `storedUser` for the other. The
`inMemoryIdentity` `holding` option only delays a call. It cannot reorder the queue, and the HANDOFF
says so itself: "the held use-case blocks the one queued behind it". Whatever order the app enqueues
the two use-cases in, both runs of the recipe test that same order: one holds the first use-case and
the other delays the second. `web-wiring` would follow it and believe the other order was covered
when it was not.

Rewrite the note. The reducer suite covers both orders: it already has "callback then restore" and
"restore then callback". The app test can only cover the order the app really produces, plus the
failed-callback case from the blocker above. If `web-wiring` needs the restore-first order in an app
test, it has to reach it another way, for example by rendering `/` first and only then going to
`/auth/callback`. The note should say that holding a call does not change the order.

### nit: sign-out waits with no feedback, and a hung `endSession` blocks the queue

`packages/use-cases/identity/signOut.ts:8-15`, `HANDOFF.md:36-37`

I accept the deviation of awaiting `endSession` before yielding `signedOut`, on its merits:

- With the real adapter, the page leaves during the await. Yielding `signedOut` first would only
  flash "Sign in" before Keycloak's page loads.
- `signedOut` then always means the stored session is cleared. If the User reloaded during an early
  `signedOut`, they would come back signed in.
- When Keycloak is down and `signoutRedirect` rejects (manual step 7), the User still gets
  `signedOut` and then `signOutIncomplete`, which shows "Sign in".

While it waits, though, the User sees their name and a "Sign out" button that is still enabled and
gives no sign that anything happened. If `endSession` neither settles nor navigates (for example, a
discovery fetch that hangs), the serial queue is blocked for good, and so is any later `signIn` or
`signOut`. HANDOFF warns `web-wiring` about this for `signIn` but not for `signOut`. Add the same
warning for `signOut`: do not await its task, and a second click only queues behind the first.
`AccountContract` has no "signing out" status, so better feedback is a follow-up, not this node's
job.

### nit: one fixed message also covers failures that are not sign-in

`packages/use-cases/identity/reportingSessionFailures.ts:4`

I accept the deviation of a single message. The plan names this message, and the provider's error
text never reaches the User, which is the point. The copy is wrong in two places:

- A stored session that cannot be read on page load shows "Signing in didn't work. Try again." to a
  User who did not try to sign in.
- A `throw()` into `signOut` ends `failed` with the same sign-in message. Only a caller can cause
  this.

Neither is likely. Something like "Your sign-in didn't work. Try again." would also fit the restore
case, but this can wait.

### nit: a restore failure after a successful callback drops the User

`packages/use-cases/identity/sessionReducer.ts:64-65`

When the callback runs first and succeeds, and the restore's `storedUser()` then rejects,
`sessionFailed` moves the state from `signedIn` to `failed` and drops the User. This needs
sessionStorage to fail right after a write, so it is unlikely. I found it by reading the code and did
not probe it.

### Note for `web-wiring` and `oidc-adapter` (not a finding against this node)

`oidc-client-ts` is not installed anywhere yet, so I could not confirm this. If its redirect
navigator rejects when the page comes back from the back/forward cache (Back from Keycloak's login
page), `signIn` yields `sessionFailed`. The User then sees "Signing in didn't work" only because they
pressed Back. If it never rejects, the header stays on a disabled "Signing in…". `oidc-adapter`
should check which happens.

## Checked and sound

- **Scope.** The node matches the DAG row: `user`, `ports`, `events`, `safeReturnTo`,
  `reportingSessionFailures`, the four use-cases, `sessionReducer` and `SessionState`, `testPorts`,
  `neverThrows.test.ts`, `inMemoryIdentity` with its tests, and the exports. It touches nothing that
  belongs to another node. The diff against `feat/web-auth` adds export lines only.
- **Port.** The port matches plan §2 exactly. It names no auth technology. The JSDoc records the
  "clears first, then rejects" contract and that `redirectToSignIn` may never settle.
- **Never throwing.** The use-cases never throw. `reportingSessionFailures` mirrors
  `notes/reportingFailures.ts`, and `neverThrows.test.ts` covers rejecting ports, throwing ports, a
  caller's `throw()`, and a second `throw()`.
- **`signIn`.** It yields `signInStarted` before it calls the redirect, so a redirect that never
  settles does no harm. `completeSignIn` returns the checked path, or `/` on every failure, which
  meets the brief.
- **`safeReturnTo`.** It covers every case in the plan's table, plus tab, NUL, DEL and C1.
- **Reducer.** It is exhaustive (`satisfies never`). Apart from the blocker, both orders end signed
  in.
- **`inMemoryIdentity`.** It gives app tests control over timing (`holding`, `release`, `calls`,
  `redirects`, `currentUser`). A held call that is never released stands in for a redirect that never
  settles. It follows the `endSession` contract and copies Users in and out. It imports
  `@nanite/use-cases` as types only and uses no zod, which is right for a test-only adapter.
- **Layers.** Use-cases import nothing outside their package, and adapters import use-cases as types
  only. The tests use no `vi.mock` or spies, and fake only at the port.
- **Red tests.** I reproduced three of `red-tests.md`'s entries, and each went red as recorded:
  - always returning `signedOutState` for `noSessionFound` failed "ignores a missing session while
    completing a sign-in";
  - awaiting the redirect before `signInStarted` failed "reports the start before the redirect…",
    which timed out at 5 s;
  - rejecting before clearing in the in-memory `endSession` failed "clears the stored session, then
    rejects…".

  After each, I restored the file and `cmp` showed it byte-identical.
- **Manual steps.** Steps 1–3 run as written. Their counts match (190 use-cases tests, 83 adapters
  tests). I re-ran `drive.mjs`: exit 0, 24 `OK` lines, and output identical to `drive.log`. The steps
  are missing a "callback fails, then restore" scenario (see the blocker).
- **SUMMARY.md.** Every claim matches its evidence file. There are no screenshots, since the node has
  no UI.
- **Code check.** `timeout 300 pnpm code-check`, run unpiped in the worktree: **exit 0**. It printed
  no warnings or diagnostics. Tests: use-cases 190, components 34, adapters 83, widgets 39,
  features 60, web 33.
- **Hygiene.** I made the probes in a scratch copy, which is now deleted. The worktree's
  `git status` is unchanged apart from this file.
