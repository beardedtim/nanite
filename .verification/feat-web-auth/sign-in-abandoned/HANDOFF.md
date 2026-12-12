# Hand-off notes from sign-in-abandoned

## For `web-wiring`

These notes update identity-domain's "For `web-wiring`" notes; where they differ, these win.

**New event: `signInAbandoned`** (in `IdentityEvent`). It means the page came back to the app before
the User signed in: they clicked **Sign in**, then pressed Back on Keycloak's page, and the browser
restored the app from its back/forward cache. oidc-client-ts resolves `signinRedirect()`'s promise on
`pageshow`, so `redirectToSignIn` resolves at that moment.

**`signIn({ returnTo }, { identity })` now yields**:

| `redirectToSignIn` | Events | Task settles? |
| --- | --- | --- |
| never settles (the page left) | `signInStarted` | never; the page is gone |
| resolves (the page came back) | `signInStarted`, `signInAbandoned` | yes, returns `undefined` |
| rejects (the redirect could not start) | `signInStarted`, `sessionFailed` | yes, returns `undefined` |

**Reducer rule.** `signInAbandoned` returns `{ status: "signedOut", user: undefined, error: undefined }`
only from `redirecting`. From any other status (`checking`, `signedOut`, `completing`, `signedIn`,
`failed`) it is ignored and the same state object is returned. So the header goes from the disabled
"Signing in…" back to "Sign in", and a late come-back cannot undo a sign-in or a failure.

**The serial queue.** A `signIn` queue task settles only if the page comes back (or the redirect
rejects). Until then every task queued after it waits. In the real app that is harmless: the page has
left, or it comes back and the task finishes, unblocking the queue. In app tests it matters:

- With `createInMemoryIdentity`, a clicked "Sign in" leaves the queue blocked behind it for the rest
  of the test, because the in-memory redirect never settles by itself (as the real page would have
  left). After clicking "Sign in", assert only what the User sees at that moment ("Signing in…",
  disabled, and `identity.redirects`), and do not expect any later use-case (sign out, a callback, a
  restore) to run in the same test unless you bring the page back first.
- To test Back from the sign-in page: click "Sign in", wait for "Signing in…" (or for
  `identity.redirects` to hold the path), call `identity.comeBack()`, then expect "Sign in" again,
  enabled and with no alert. Anything queued behind the sign-in then runs.
- Do not await the `signIn` task anywhere in the app; nothing should wait on it.

**In-memory hook: `identity.comeBack()`** (on the object `createInMemoryIdentity` returns).

- `redirectToSignIn(returnTo)` records the call in `calls` and `returnTo` in `redirects` at once,
  synchronously, then stays pending until `comeBack()`.
- `comeBack()` resolves every redirect that has left the page. A redirect made after it leaves again
  and waits for the next `comeBack()`. Calling it with no redirect away does nothing.
- `failing: ["redirectToSignIn"]` still rejects at once (never pending), so `signIn` ends with
  `sessionFailed`.
- `holding: ["redirectToSignIn"]` still works: the held call is recorded at once but has not left the
  page, so `comeBack()` does not bring it back; after `release("redirectToSignIn")` it leaves and
  waits for `comeBack()`. `release` is not the come-back hook.

**Glossary.** The event name uses the glossary's words (User, Sign in). `web-wiring` adds **Sign in**
(and **Session**) to `.docs/GLOSSARY.md`.

## For `oidc-adapter` (already built; for review only)

`redirectToSignIn` should return `signinRedirect()`'s promise as it is: resolve on `pageshow`, reject
if the redirect could not start. The `Identity` port's doc comment now says exactly that. Nothing in
this node touches the adapter.
