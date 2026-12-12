# Manual test steps: Identity returns a Result (b5-identity-result)

The `Identity` port now answers every expected failure as an `err` with a `kind`
(`unavailable`, `rejected`, `unreadable`) instead of rejecting. The OIDC and in-memory adapters,
the use-case fakes and the four identity use-cases follow. `signOut` now yields `signedOut`
**before** it asks the provider, so a bug in `endSession` gives `signedOut` then `sessionFailed`.

Run every command from the worktree root,
`/home/mothew/Projects/nanite/.worktrees/b5-identity-result` (or the same paths on
`feat/result-ports` once merged). `E` below means
`.verification/feat-result-ports/b5-identity-result`.

## Setup

1. `pnpm install --frozen-lockfile`
2. First run on a machine only: `pnpm --filter @nanite/app-web exec playwright install chromium`.
3. For steps 5–8 only: Keycloak running on :8180 with the `nanite` realm (user `alice`, password
   `alice`). Check with
   `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8180/realms/nanite/.well-known/openid-configuration`
   (expect `200`). If it is not running, start it the documented way:
   `docker compose -f services/api/compose.yaml up -d --wait keycloak`. Do not stop or recreate it;
   other worktrees share it.
4. For steps 5–8 only: start the app on port **5206**, in its own process group:

   ```sh
   setsid pnpm --filter @nanite/app-web exec vite --port 5206 --strictPort > /tmp/dev-5206.log 2>&1 < /dev/null &
   timeout 60 bash -c "until curl -s -o /dev/null http://localhost:5206/; do sleep 1; done"
   ```

   Stop it afterwards by its process group: `ps -o pgid= -p $(lsof -t -i :5206 -sTCP:LISTEN)` gives
   the group; `kill -- -<pgid>`; then `curl http://localhost:5206/` must fail.

## Steps

### Checks

1. `timeout 900 pnpm code-check; echo exit=$?`
   **Expect:** no diagnostics, `exit=0`. Tests: use-cases 237 (was 235), adapters 141 (was 128),
   app-web 46 (unchanged). (log: `E/code-check.log`)

### The port, adapters and use-cases (no UI)

2. `(cd packages/use-cases && timeout 60 node --input-type=module < ../../.verification/feat-result-ports/b5-identity-result/drive.mjs); echo exit=$?`
   **Expect:** the real use-cases on the real `createInMemoryIdentity`:
   - section 1: `storedUser` told to fail answers `{"ok":false,"error":{"kind":"unavailable",…}}`;
     a URL with no callback answers `kind: "rejected"`; a failed `endSession` still clears the User;
   - section 2: sign-out with the provider failing gives events `["signedOut","signOutIncomplete"]`,
     state `signedOut`, no error, returns `false`;
   - section 3: sign-out with `endSession` **throwing** gives `["signedOut","sessionFailed"]`, no
     User shown;
   - section 4: `restoreSession`, `signIn` and `completeSignIn` each end with `sessionFailed`
     ("Signing in didn't work. Try again.") on an `err`; `completeSignIn` returns `/`.

   Every line `OK`, `all scenarios OK`, `exit=0`. (log: `E/drive.log`)
3. `(cd packages/use-cases && timeout 120 pnpm exec vitest run identity); echo exit=$?`
   **Expect:** 7 files, 71 tests pass, among them `neverThrows.test.ts > signOut > ends with a
   failure event, not a throw, when every port throws` and `signOut.test.ts > reports signed out
   before the provider answers, which may never happen`. `exit=0`.
4. `(cd packages/adapters && timeout 120 pnpm exec vitest run --project browser oidc inMemoryIdentity); echo exit=$?`
   **Expect:** 5 files, 63 tests pass. `oidcIdentityErrors.test.ts` maps an `ErrorResponse` and
   the library's missing/unknown-state errors to `rejected`, `TypeError: Failed to fetch` to
   `unavailable`, a profile with no `sub` to `unreadable`, and when both sign-out and removal fail
   answers the removal's failure (`SecurityError: blocked`); `oidcManager.test.ts` shows the real
   `UserManager` answering `rejected` for a URL with no callback or an unknown state, and
   `unavailable` (session cleared) when signing out at an unreachable provider. `exit=0`.

### The real web app against the real Keycloak (http://localhost:5206)

Steps 5–8 are scripted in `E/record.mjs`. Run it with Keycloak up and the app on 5206:
`(cd apps/web && timeout 120 node --input-type=module < ../../.verification/feat-result-ports/b5-identity-result/record.mjs); echo exit=$?`
**Expect:** four `OK` lines, `all steps OK`, `exit=0` (log: `E/record.log`, video: `E/flow.webm`).

Keycloak's `nanite-web` client only accepts `http://localhost:5173` as redirect URI and web
origin. The script bridges this in the browser only (it rewrites `redirect_uri`,
`post_logout_redirect_uri` and `Origin` to :5173 on requests to Keycloak, re-addresses CORS
answers and `Location` headers to :5206). Neither the app nor Keycloak is changed. "Keycloak
unreachable" is simulated in the browser only: every request to :8180 is aborted as a refused
connection; the container keeps running. To do steps 5–8 by hand instead, run the app on 5173
(`pnpm dev`, if 5173 is free) and block `localhost:8180` in DevTools (Network > Request blocking)
before step 7.

5. Open http://localhost:5206/notes.
   **Expect:** the Notes screen with **Sign in** at the right of the header.
   (`E/01-signed-out.png`)
6. Click **Sign in**; on Keycloak's page sign in as `alice` / `alice`.
   **Expect:** back on http://localhost:5206/notes with `alice` and **Sign out** in the header.
   (`E/02-signed-in.png`)
7. Make Keycloak unreachable (the script blocks :8180), then reload the page.
   **Expect:** still `alice` with **Sign out**: the stored session is read without Keycloak.
   (`E/03-keycloak-down-still-signed-in.png`)
8. Click **Sign out**.
   **Expect:** the page stays on http://localhost:5206/notes; the header shows **Sign in**
   (enabled), `alice` is gone, there is **no** alert; `sessionStorage` no longer holds
   `oidc.user:http://localhost:8180/realms/nanite:nanite-web`; the only request made during
   sign-out was the refused `GET …/.well-known/openid-configuration`.
   (`E/04-signed-out-keycloak-down.png`, `E/record.log` step 4)

## Not covered

- **No "incomplete" message is shown in the app.** The DAG row's observable says the app "says it
  was incomplete". The app never has: `sessionReducer` maps `signOutIncomplete` to signed out with
  no error, and `apps/web/test/signing-in.test.tsx` ("shows Sign in, with no error, even when the
  provider cannot be reached") pins that. The plan keeps today's wording (D4, "Out of scope: new
  wording for the User"), and the reducer and UI are outside this node's files. That
  `signOutIncomplete` is emitted is shown by step 2 (section 2) and the unit tests, not on screen.
- The sign-out where `endSession` **throws** (R1) is shown through the use-case (step 2, section 3,
  and the unit tests), not in the real app: the real adapter can't be made to throw without
  changing code.
- The OIDC `ErrorResponse` → `rejected` mapping is tested with a constructed `ErrorResponse` (step
  4), not with Keycloak actually refusing a code in the browser. Either way the User sees the same
  "Signing in didn't work" message (D4).
