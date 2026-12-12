# Orchestrator acceptance: b5-identity-result

Run by hand in the worktree, 2026-12-12. Keycloak on :8180 answered 200; the app ran on 5206.

| Step | Result | Seen |
| --- | --- | --- |
| 1 `pnpm code-check` | PASS | exit 0; use-cases 237, adapters 141, web 46; 204 modules, no violations |
| 2 `drive.mjs` | PASS | `all scenarios OK`; sign-out with provider failing: `signedOut`, `signOutIncomplete`, returns false; `endSession` throwing: `signedOut`, `sessionFailed`; restore/signIn/completeSignIn end in `sessionFailed`, completeSignIn returns `/` |
| 3 identity use-case tests | PASS | 7 files, 71 tests |
| 4 oidc and in-memory adapter tests | PASS | 5 files, 63 tests |
| 5–8 real app against Keycloak (`record.mjs`) | PASS | four `OK` lines, `all steps OK`: signed out → signed in as alice → reload with :8180 blocked keeps alice → Sign out: on /notes, Sign in enabled, alice gone, 0 alerts, stored session cleared |

Opened `03-keycloak-down-still-signed-in.png` (alice, Sign out) and
`04-signed-out-keycloak-down.png` (Sign in, no alert). The server was stopped by its process group;
`curl` afterwards exited 7.

Diff read in full: the identity files in use-cases and adapters, one export line in `index.ts`.

Break test: moved `yield { type: "signedOut" }` after `await endSession()` in `signOut.ts`. Two
tests failed: neverThrows "ends with a failure event, not a throw, when every port throws" and
signOut "reports signed out before the provider answers". Restored, `cmp` identical.

The DAG row's "says it was incomplete": per the user's decision (plan G8), the check expects
signed out with no message, which is what step 8 shows.

Review: round 1 APPROVE with 4 nits, all fixed; round 2 APPROVE.
