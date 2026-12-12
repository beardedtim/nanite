# Manual test steps: Back from the sign-in page returns to "Sign in" (`sign-in-abandoned`)

This node has no UI. Every step is a command run from the root of the worktree
(`/home/mothew/Projects/nanite/.worktrees/sign-in-abandoned`, or the repo root once merged).

## Setup

```sh
pnpm install
# first run on this machine only:
pnpm --filter @nanite/app-web exec playwright install chromium
```

## Steps

1. `timeout 300 pnpm --filter @nanite/use-cases test; echo exit=$?`
   **Expect:** `Test Files  23 passed (23)`, `Tests  202 passed (202)`, `exit=0`. Among them, in
   `identity/signIn.test.ts`: "reports the start, redirects with the return path, then reports the
   sign-in abandoned when the page comes back" and "reports the sign-in abandoned only once the page
   comes back"; in `identity/sessionReducer.test.ts`: "is signed out when the page comes back before
   signing in" and five "ignores an abandoned sign-in while …" cases.

2. `timeout 300 pnpm --filter @nanite/adapters test; echo exit=$?`
   **Expect:** `Test Files  8 passed (8)`, `Tests  86 passed (86)`, `exit=0`. Among them, in
   `memory/inMemoryIdentity.test.ts`: "records each redirect's return path as soon as it is called",
   "leaves the page on a redirect, settling only when the page comes back", "leaves the page again on
   a redirect after the page came back", "does not bring back a held redirect, which has not left the
   page yet".

3. `(cd packages/use-cases && timeout 60 node --input-type=module < ../../.verification/feat-web-auth/sign-in-abandoned/drive.mjs); echo exit=$?`

   The script (`drive.mjs`, in this folder) loads the real `@nanite/use-cases` and `@nanite/adapters`
   sources through Vite, runs the real use-cases on `createInMemoryIdentity`, and prints each event
   and the `SessionState` it reduces to (`JSON.stringify` leaves out fields that are `undefined`).
   **Expect** (saved output: `drive.log`):
   - "Sign in from /notes?x=1, then the page comes back": `noSessionFound` → `signedOut`;
     `signInStarted` → `{"status":"redirecting"}`; `OK signIn settles while the page is away: false`;
     `OK redirects recorded by the adapter: ["/notes?x=1"]`; then `identity.comeBack()`,
     `signInAbandoned` → `{"status":"signedOut"}`, `returns undefined`, and the last check
     `OK state: {"status":"signedOut"}`.
   - "Sign in when the redirect cannot start": `signInStarted`, then `sessionFailed` →
     `failed` with `"Signing in didn't work. Try again."` (no `signInAbandoned`).
   - "The page comes back late, after a sign-in completed": after the callback's `signedIn`, the late
     `signInAbandoned` leaves the state `signedIn` with `alice`.
   - The identity-domain scenarios that follow are unchanged and all `OK`.
   - No line starts `FAIL`, the last line is `all scenarios OK`, and `exit=0`.

## Not covered

- The real OIDC adapter and a real Back from Keycloak's page with a back/forward-cache restore
  (`oidc-adapter`, `web-wiring`).
- The app's serial queue and header in React (`web-wiring`; see `HANDOFF.md`).
