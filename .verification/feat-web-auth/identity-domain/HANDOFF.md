# Hand-off notes from identity-domain

## For `oidc-adapter`

- Implement `Identity` (`import type { Identity, SignedInUser } from "@nanite/use-cases"`). The port
  is exactly the plan's §2 shape; `handleSignInCallback` resolves `{ user, returnTo }` with readonly
  fields.
- Return `returnTo` raw: the use-cases apply `safeReturnTo` on the way out (`signIn`) and on the way
  back (`completeSignIn`). The adapter does not need to check it, though it may.
- Errors' text never reaches the User: every failure becomes `sessionFailed` with the fixed
  `unexpectedSessionFailure` ("Signing in didn't work. Try again."). So the adapter may throw any
  error.
- `endSession` must clear the stored session before it rejects (the in-memory adapter does the same;
  `signOut` relies on it to yield `signedOut` even on rejection).
- `handleSignInCallback` must leave the User stored, so a later `storedUser()` returns them (the
  restore-after-callback order depends on it).

## For `web-wiring`

**Use-cases** (all take `{ identity }` as their ports and never throw; drive them with `next()`):

| Use-case | Events | Returns |
| --- | --- | --- |
| `restoreSession({ identity })` | `sessionRestored { user }` or `noSessionFound`; `sessionFailed` if the stored session cannot be read | `SignedInUser \| undefined` |
| `signIn({ returnTo }, { identity })` | `signInStarted`, **then** it awaits `redirectToSignIn`; `sessionFailed` if the redirect rejects | `undefined` |
| `completeSignIn({ identity })` | `signInCompleting`, then `signedIn { user, returnTo }` or `sessionFailed` | `string`: the checked return path, or `"/"` on failure |
| `signOut({ identity })` | `signedOut`, then `signOutIncomplete` if `endSession` rejected | `boolean`: whether the provider ended its session too |

- `completeSignIn`'s return value is the `Promise<string>` the provider needs: drain the generator,
  folding each event, and resolve with its `done` value. It is `"/"` on every failure, including a
  caller's `throw()`.
- **`signIn` and the serial queue.** The real redirect navigates away and its promise may never
  settle, so a queue task that drains `signIn` to the end may never finish. That is harmless when the
  page is leaving, but do not make anything wait on that task. If the redirect rejects, the generator
  ends with `sessionFailed` and the task finishes.
- **`signOut` and the serial queue.** `signOut` awaits `endSession` before it yields `signedOut`.
  With the real adapter the page navigates to Keycloak during that await, so its task may never
  settle either, and the header keeps showing the name until the page leaves. Do not make anything
  await the `signOut` task. A second click on "Sign out" only queues behind the first; if
  `endSession` neither settles nor navigates, the queue stays blocked. (`AccountContract` has no
  "signing out" status; better feedback is a follow-up.)
- **Reducer**: `sessionReducer(state, event)`, starting from `initialSessionState`
  (`{ status: "checking", user: undefined, error: undefined }`). `SessionState` is
  `{ status, user, error }`; `user` is set only while `signedIn`, `error` only while `failed`. It
  maps straight onto `AccountContract` (`userName = state.user?.name`).
  - `noSessionFound` only ends `checking`; from any other status it is ignored. So a restore that
    settles during or after the callback cannot undo it: not `completing`, and not the `failed`
    state (with its error) of a callback that failed.
  - `sessionRestored` after `signedIn` stays `signedIn`, so the callback-then-restore order ends
    signed in. Both orders are tested in `sessionReducer.test.ts`.
  - `signOutIncomplete` leaves `{ status: "signedOut" }` with no error: the app shows "Sign in".
  - `signInStarted` → `redirecting`, `signInCompleting` → `completing`, `sessionFailed` → `failed`.
- Exports also include `safeReturnTo`, `homePath` (`"/"`), `unexpectedSessionFailure`,
  `SessionStatus`, `IdentityEvent`, `IdentityPorts`, `SignInInput`, `SignedInUser`.

**`createInMemoryIdentity(options)`** (from `@nanite/adapters`) for `renderApp`:

| Option | Meaning |
| --- | --- |
| `user?: SignedInUser` | The User stored at the start (restore finds them). Omit for signed out. |
| `callback?: { user, returnTo }` | What `handleSignInCallback` answers. Without it, it rejects (a URL with no callback). Every call answers the same callback, like the OIDC adapter's StrictMode cache, and stores its User. |
| `failing?: IdentityMethod[]` | Those methods reject. `endSession` clears the stored User first. |
| `holding?: IdentityMethod[]` | Calls to those methods are recorded, then wait, doing nothing, until `release(method)`. |

The returned object is an `Identity` plus:

- `calls`: every method name called so far, in call order (a held call is recorded when it arrives).
  Use it to assert which of restore (`"storedUser"`) and callback (`"handleSignInCallback"`) ran
  first.
- `redirects`: the `returnTo` of each `redirectToSignIn` call ("Sign in from `/notes?x=1`" →
  `["/notes?x=1"]`).
- `currentUser()`: the stored User now (e.g. `undefined` after a failing sign-out).
- `release(method)`: lets the held calls of `method` go on, now and later.

**"Whichever runs first", the restore or the callback.** `holding` only delays a call; it cannot
reorder the queue. On one serial queue the held use-case blocks the one queued behind it, so holding
either method tests the same order, the one the app enqueues. So:

- The reducer suite (`sessionReducer.test.ts`) covers both orders: callback then restore, restore
  then callback, a restore settling during the callback, and a failed callback followed by a restore
  that finds nothing (stays `failed` with the error).
- A page load at `/auth/callback` produces **callback first** (the child's mount effect runs before
  the provider's). That is the order an app test gets by rendering `/auth/callback` directly; use
  `calls` to confirm it (`["handleSignInCallback", "storedUser"]`).
- An app test can reach **restore first** only by rendering `/` first, waiting until the restore
  has settled (the header shows "Sign in"), and then navigating to `/auth/callback`.
- `holding: ["handleSignInCallback"]` is still useful to see the in-between state ("Signing in…")
  before calling `release("handleSignInCallback")`.

Glossary: "session" here is only the User's sign-in session, never a Conversation; `web-wiring` adds
**Session** to `.docs/GLOSSARY.md` (plan §7).
