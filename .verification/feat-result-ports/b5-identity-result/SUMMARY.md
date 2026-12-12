# Summary: b5-identity-result

Saved by the orchestrator from the implementer's report (the implementer's harness refused to
write this file).

The `Identity` port returns every expected failure as an `err` with a `kind`; the OIDC and
in-memory adapters, the use-case fakes and the four use-cases follow. `signOut` yields `signedOut`
before it calls `endSession` (R1).

## Files changed

- `packages/use-cases/identity/ports.ts`: every method returns `Promise<Result<…, IdentityError>>`;
  `IdentityError` = `unavailable` | `rejected` | `unreadable`, each with `detail`.
- `packages/use-cases/index.ts`: the identity ports export line adds `IdentityError`.
- `identity/restoreSession.ts`, `signIn.ts`, `completeSignIn.ts`: on `err`, yield `sessionFailed`
  and return today's fallbacks. `identity/signOut.ts`: R1, returns `result.ok`.
  `identity/events.ts`: doc for `signedOut`.
- `identity/testPorts.ts`: `failing` → `err(unavailable)`, missing callback → `err(rejected)`;
  `throwingIdentity` unchanged.
- Tests: `neverThrows.test.ts`, `signOut.test.ts` (new: `signedOut` before the provider answers),
  `signIn.test.ts`, `completeSignIn.test.ts`.
- `packages/adapters/oidc/toSignedInUser.ts` (`unreadable`), `oidc/oidcIdentity.ts` (every
  `manager.*` call through `attempt()`; callback failures `rejected` for `ErrorResponse` or the
  library's state errors, else `unavailable`; `endSession` always runs `removeUser`; it returns
  the `removeUser` failure when that fails (the session is still stored), else the sign-out's; `handled.result` holds the `Result` promise), `memory/inMemoryIdentity.ts`.
- New `oidc/testManager.ts` (fake `OidcManager`), new `oidc/oidcIdentityErrors.test.ts`; updated
  `oidcIdentity.test.ts`, `oidcManager.test.ts` (real `UserManager`), `toSignedInUser.test.ts`,
  `inMemoryIdentity.test.ts`.
- `apps/web` unchanged; `signing-in.test.tsx` passes unchanged (Step 5.8).

## Test counts

| Package | Before | After |
| --- | --- | --- |
| use-cases | 235 | 237 |
| adapters (browser) | 128 | 141 |
| app-web | 46 | 46 |

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| code-check exit 0, run last, 204 modules, no violations | `code-check.log` |
| every behaviour red once, restored byte-identical | `red-tests.md` |
| identity suites pass 3 runs in a row | `repeat-runs.log` |
| real use-cases on the in-memory adapter: all scenarios | `drive.mjs`, `drive.log` |
| real app on 5206 against real Keycloak: sign in, Keycloak unreachable, sign out leaves the User signed out, no alert, session cleared | `record.mjs`, `record.log`, `flow.webm`, `01`–`04-*.png` |

## Deviations

- Callback state errors are matched by message: oidc-client-ts 3.5.0 exposes only `ErrorResponse`
  and `ErrorTimeout`; the state errors are plain `Error`s. The adapter lists their four messages
  (doc comment says so); real-library tests confirm two map to `rejected`.
- OIDC tests split (Biome's 300-line limit): fake manager in `oidc/testManager.ts`, failure cases in
  `oidcIdentityErrors.test.ts`.
- The neverThrows "failing port reports without a throw" check is the existing every-port-fails
  case, now driven by `err` values and asserting the full event list, renamed "ends with its
  failure events when every port returns an error". It does **not** prove the use-case handles the
  `err` itself: under D4 a use-case that throws on `err` ends in the same events through the safety
  net (the reviewer confirmed all 71 identity tests pass with `restoreSession` throwing on `err`).
  No honest seam tells them apart without spies, so the test says what it checks, and a comment
  in it names the limit.
- Review round 1: `endSession` now answers the `removeUser` failure when both calls fail (new test
  in `oidcIdentityErrors.test.ts`, red run in `red-tests.md`); `refused` renamed `rejected` in
  `oidcIdentity.ts` (R3).
- The recording bridges :5206 to :5173 in the browser (Keycloak's `nanite-web` client accepts only
  :5173). Keycloak unreachable is simulated by aborting requests to :8180 in Playwright.
- The DAG row's "says it was incomplete" can't be met: the app has never shown such a message
  (`sessionReducer` treats `signOutIncomplete` as signed out with no error). No UI change made.

## Unverified

- No "incomplete" message in the app (above).
- That each identity use-case handles an `err` on its own path rather than throwing into the
  safety net: indistinguishable at the seam under D4 (see Deviations); checked by reading the code
  only.
- A real Keycloak refusing a code: `ErrorResponse` → `rejected` tested only with a constructed
  `ErrorResponse`.
- R1 with `endSession` throwing: shown through the use-case and the drive script, not the app.
- Baseline counts: from runs at the start, output not saved.
- `pnpm test:slow` not run: no file under `http/` or `shared/`, nor the notes port, changed.
