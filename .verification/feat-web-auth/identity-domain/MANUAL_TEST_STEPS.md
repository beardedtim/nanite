# Manual test steps: identity domain and in-memory identity (`identity-domain`)

This node has no UI. Every step is a command run from the root of the worktree
(`/home/mothew/Projects/nanite/.worktrees/identity-domain`, or the repo root once merged).

## Setup

```sh
pnpm install
# first run on this machine only:
pnpm --filter @nanite/app-web exec playwright install chromium
```

## Steps

1. `timeout 120 pnpm --filter @nanite/use-cases test; echo exit=$?`
   **Expect:** `Test Files  23 passed (23)`, `Tests  195 passed (195)`, `exit=0`. The new suites are
   `identity/safeReturnTo.test.ts`, `sessionReducer.test.ts`, `restoreSession.test.ts`,
   `signIn.test.ts`, `completeSignIn.test.ts`, `signOut.test.ts` and `neverThrows.test.ts`.

2. `timeout 180 pnpm --filter @nanite/adapters test; echo exit=$?`
   **Expect:** `Test Files  8 passed (8)`, `Tests  83 passed (83)`, `exit=0`. The new suite is
   `memory/inMemoryIdentity.test.ts` (16 tests).

3. `(cd packages/use-cases && timeout 60 node --input-type=module < ../../.verification/feat-web-auth/identity-domain/drive.mjs); echo exit=$?`

   The script (`drive.mjs`, in this folder) loads the real `@nanite/use-cases` and `@nanite/adapters`
   sources through Vite, runs the real use-cases on `createInMemoryIdentity`, and prints each event
   and the `SessionState` it reduces to (`JSON.stringify` leaves out fields that are `undefined`).
   **Expect**, in order (saved output: `drive.log`):
   - "Restore with no stored session": `noSessionFound` → `{"status":"signedOut"}`.
   - "Restore with alice stored": `sessionRestored` → `signedIn` with `alice`.
   - "Sign in from /notes?x=1": `signInStarted` → `redirecting`; the adapter recorded the redirect
     `["/notes?x=1"]`.
   - "Callback, then restore": `signInCompleting` → `completing`, `signedIn` → `signedIn`, returns
     `"/notes?x=1"`; the restore after it yields `sessionRestored` and the state stays `signedIn`.
   - "Restore, then callback": `noSessionFound` → `signedOut`, then the callback ends `signedIn`.
   - "Restore settles while a held callback is completing": the restore's `noSessionFound` leaves the
     state `completing`; after `release`, `signedIn`.
   - "Sign out": `signedOut` → `{"status":"signedOut"}`, returns `true`, stored User `undefined`.
   - "Sign out when endSession fails": `signedOut`, then `signOutIncomplete`, state stays
     `{"status":"signedOut"}` with no error, returns `false`, stored User `undefined`.
   - "Unsafe returnTo": signing in from `//evil.com` redirects with `["/"]`; a callback with
     `https://evil.com` yields `signedIn` with `"returnTo":"/"` and returns `"/"`.
   - "Callback fails": `sessionFailed` with `"Signing in didn't work. Try again."` → `failed`,
     returns `"/"`.
   - "Callback fails, then restore finds nothing": after the callback's `sessionFailed` the state is
     `failed` with the error; the restore's `noSessionFound` leaves it `failed` with
     `"error":"Signing in didn't work. Try again."` (two `OK` lines: status and error).
   - Every check line starts `OK`, the last line is `all scenarios OK`, and `exit=0`.

## Not covered

- The OIDC adapter and anything in the app (`oidc-adapter`, `web-wiring`).
- Running the use-cases through the app's serial queue in React (`web-wiring`).
