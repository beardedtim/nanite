# Orchestrator acceptance: keycloak-web-client

Run by the orchestrator in the worktree, 2026-12-11. Logs in `orchestrator/`.

| Step | Result | What I saw |
| ---- | ------ | ---------- |
| 1. recreate Keycloak | PASS | `Container nanite-api-keycloak-1 Healthy`, `exit=0` (`orchestrator/step1.log`) |
| 2. `check-web-client.sh` | PASS | 15 PASS lines, `ALL PASS`, `exit=0`; output matches the Expect list (`orchestrator/step2.log`) |
| 3. login page in a browser | PASS | Headless Chromium: title "Sign in to nanite", heading "Sign in to your account" (`orchestrator/step3-login.png`, `steps-3-4.log`) |
| 4. wrong redirect URI in a browser | PASS | "We are sorry… Invalid parameter: redirect_uri" (`orchestrator/step4-bad-redirect.png`, opened and checked) |
| 5. compose comments | PASS | Lines 46–57 describe both clients (`orchestrator/step5.log`) |
| 6. `pnpm test:slow` | PASS | services/api 47, adapters 20, `exit=0` (`orchestrator/step6-test-slow.log`) |

- **Red test (mine):** removed `pkce.code.challenge.method` from `nanite-web` with `jq`, recreated
  Keycloak: the missing- and plain-challenge checks FAILED, `exit=1`. Restored; `cmp` identical;
  recreated; `ALL PASS` again (`orchestrator/red-orchestrator.log`).
- **Diff read:** only `nanite-realm.json` (the client, matching §1) and `compose.yaml` (comments).
- **Check command:** `pnpm code-check` exit 0, no diagnostics; counts equal the baseline
  (`orchestrator/code-check.log`).
- **Review nit 1** (step 3 Expect not checkable) fixed by the orchestrator in `MANUAL_TEST_STEPS.md`.
  Nit 2 (reviewer could not reproduce a red test) is covered by the red test above.

Keycloak is left running with this worktree's realm mounted; it is recreated from the feature
branch checkout after merge.
