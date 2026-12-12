# Red tests: sign-in-abandoned

Each behaviour was broken with one deliberate edit (made by
`/tmp/claude-1000/s/854010308955/scratchpad/red.py`, a throwaway script), the named suite was run,
it failed, and the file was restored from a backup and confirmed byte-identical with `cmp`. Full
output of every run: `red-runs.log` (each block shows the exact bug, the failing tests, `test exit=1`
and `restored: cmp identical`). 10 of 10 went red, 10 restores identical; `git status` afterwards
showed only the intended changes.

| Behaviour | Deliberate bug (file: change) | Went red (excerpt) |
| --- | --- | --- |
| `signIn` yields `signInAbandoned` when the redirect resolves | `use-cases/identity/signIn.ts`: drop the `signInAbandoned` yield | "reports the start, redirects …, then reports the sign-in abandoned …": `expected [ { type: 'signInStarted' } ] to strictly equal [ …(2) ]`; "… only once the page comes back" |
| `signInAbandoned` waits for the redirect (and a rejected redirect ends with `sessionFailed` only) | same file: yield `signInAbandoned` before awaiting the redirect | "reports the sign-in abandoned only once the page comes back": `expected true to be false`; "reports a failure instead of throwing when the redirect fails": got 3 events |
| Reducer: `signInAbandoned` from `redirecting` → `signedOut` | `use-cases/identity/sessionReducer.ts`: `return state` | "is signed out when the page comes back before signing in": `expected { status: 'redirecting' … } to strictly equal { status: 'signedOut' … }` |
| Reducer: ignored from any other status | same file: always `return signedOutState` | 5 × "ignores an abandoned sign-in while checking / signed out / completing a sign-in / signed in / failed" |
| In-memory redirect stays pending (the page left) | `adapters/memory/inMemoryIdentity.ts`: drop the `away` wait | "leaves the page on a redirect …", "leaves the page again …", "does not bring back a held redirect …": `expected true to be false` |
| `comeBack()` resolves the redirects that left | same file: `comeBack` resolves nothing | the same 3 tests: `Test timed out in 15000ms` |
| A redirect after `comeBack()` leaves again | same file: return at once when `redirects.length > 1` | "leaves the page again on a redirect after the page came back" |
| A held redirect is not brought back before release | same file: register in `away` before `arrive` | "does not bring back a held redirect, which has not left the page yet" |
| Redirects recorded as soon as the call arrives | same file: push `redirects` after `await arrive(...)` (the old order) | "records each redirect's return path as soon as it is called": `expected [] to strictly equal [ '/notes?x=1' ]` |
| `failing: ["redirectToSignIn"]` still rejects at once | same file: wait in `away` before `failIfTold` | existing "rejects redirectToSignIn when told to fail": `Test timed out in 15000ms` |
