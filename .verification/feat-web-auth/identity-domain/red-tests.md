# Red tests: identity-domain

Each behaviour was broken with one deliberate edit, the named suite was run, it failed, and the file
was restored from a backup and confirmed byte-identical with `cmp`. The files are new (untracked), so
`cmp` against the backup is the restore check. Full output of every run: `red-runs.log` (each block
shows the bug, the failing tests, `test exit=1` and `restored: cmp identical`). The first 26 runs were
made on the first round's code; the two runs under "Review round 1 changes" in `red-runs.log` were
made on the final code. 28 of 28 went red, 28 restores identical. The first round's `completing` red
run broke a line the review replaced; its test still guards the same case under the new rule.

| Behaviour | Deliberate bug (file: change) | Went red |
| --- | --- | --- |
| `safeReturnTo` refuses `/\host` | `identity/safeReturnTo.ts`: drop `path[1] !== "\\"` | `sends another host, by backslash to /` |
| `safeReturnTo` refuses control characters | same file: drop `!controlCharacter.test(path)` | newline, tab, NUL, DEL, C1 cases (5) |
| `safeReturnTo` refuses `//host` | same file: drop `path[1] !== "/"` | `sends another host to /` |
| `safeReturnTo` needs a leading `/` | same file: drop `path.startsWith("/")` | full URL, relative path, empty string (3) |
| `noSessionFound` ignored while `completing` (first round's rule) | `identity/sessionReducer.ts`: always return `signedOutState` | `ignores a missing session while completing a sign-in` |
| Review 1: `noSessionFound` only ends `checking` | same file: put back the first round's rule (`state.status === "completing" ? state : signedOutState`) | `ignores a missing session once failed / redirecting / signed in`, `keeps a failed callback's error when the restore after it finds nothing` (4) |
| Review 1: `noSessionFound` still ends `checking` | same file: always return `state` | `is signed out when no session is found` |
| `signOutIncomplete` stays `signedOut`, no error | same file: `signOutIncomplete` → `failed` with an error | 2 tests, incl. `ends signed out after a sign-out the provider could not finish` |
| `sessionRestored` (also after `signedIn`) is signed in | same file: `sessionRestored` → `signedOutState` | 2 tests, incl. `ends signed in when the callback is handled before the restore` |
| `sessionFailed` shows its message | same file: `error: undefined` | `drops the User and shows the message when something fails` |
| `restoreSession` reports the stored User | `identity/restoreSession.ts`: yield `noSessionFound` instead | `reports and returns the User in the stored session` |
| `signIn` yields `signInStarted` before awaiting the redirect | `identity/signIn.ts`: await the redirect, then yield | `reports the start before the redirect, which may never settle` (timed out at 5 s) |
| `signIn` applies `safeReturnTo` | same file: pass `input.returnTo` straight through | `redirects with / when the return path leaves the app` |
| `completeSignIn` applies `safeReturnTo` to event and result | `identity/completeSignIn.ts`: `returnTo = callback.returnTo` | `goes to / when the return path leaves the app` |
| `completeSignIn` returns `/` on failure | same file: fallback `"/notes"` | `reports a failure instead of throwing, and returns /, when the callback fails` |
| `signOut` yields `signOutIncomplete` after `signedOut` | `identity/signOut.ts`: drop the `signOutIncomplete` yield | `reports signed out, then incomplete, …` |
| `signOut` returns whether the provider ended its session | same file: `return true` | same test |
| Use-cases never throw | `identity/reportingSessionFailures.ts`: drop the `try/catch` round `yield*` | 17 tests across the use-case suites and `neverThrows.test.ts` |
| A second caller `throw()` keeps the fallback | same file: drop the `try/catch` round the failure yield | `keeps its fallback when the caller throws again after the failure` (×4) |
| A handled callback stores its User | `memory/inMemoryIdentity.ts`: drop `stored = copied(callback.user)` | `answers the queued callback and stores its User`, `holds a call until …` |
| No queued callback rejects | same file: answer a made-up User instead of throwing | `rejects the callback when none is queued, storing nothing` |
| `endSession` clears before rejecting | same file: reject before clearing | `clears the stored session, then rejects, when ending it fails` |
| `failing` makes methods reject | same file: only `endSession` honours `failing` | `rejects storedUser/redirectToSignIn/handleSignInCallback when told to fail` (3) |
| Redirects are recorded | same file: drop `redirects.push` | `records each redirect's return path` |
| Calls are recorded in order | same file: drop `calls.push` | `records every call in order`, `holds a call …` |
| `holding` waits for `release` | same file: never hold | `holds a call until it is released …`, `lets a held call settle after one that started later` |
| `release` also lets later calls through | same file: drop `held.delete` | `lets later calls through once a method is released` (timed out) |
| Users are copied in and out | same file: return the stored object | `never shares a User with its caller` |

One edit stayed green and was acted on: removing `restoreSession`'s own `catch` (which yielded the
same message as `reportingSessionFailures`) changed nothing, so the inner `catch` blocks in
`restoreSession`, `signIn` and `completeSignIn` were removed as redundant: the wrapper reports their
failures with the same fixed message and fallback. The behaviour is guarded by the "Use-cases never
throw" row.
