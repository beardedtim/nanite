# Orchestrator acceptance: keycloak-dev

Run by the orchestrator in `.worktrees/keycloak-dev`, exactly as `MANUAL_TEST_STEPS.md` writes them.
Output: `orchestrator-steps.log`.

| Step | Result | What I saw |
| ---- | ------ | ---------- |
| 1. `up -d --wait keycloak` | PASS | `Container nanite-api-keycloak-1 Healthy`, `exit=0` |
| 2. health status | PASS | `healthy` |
| 3. `check-token.sh` | PASS | five PASS lines, `ALL PASS`, `exit=0`; `iss` `http://localhost:8180/realms/nanite`, `aud` `"nanite-api"`, UUID `sub`, `azp` `nanite-dev` |
| 4. token by hand | PASS | `iss`, `aud: "nanite-api"`, non-empty `sub` |
| 5. wrong password | PASS | `{"error":"invalid_grant","error_description":"Invalid user credentials"} 400` |
| 6. `--force-recreate` and step 3 again | PASS | `exit=0`, `ALL PASS` |
| 7. stop and rm | PASS | `Stopped`, `Removed`; `nanite-api-database-1` still running |

## Red check of my own

Removed `protocolMappers` from `nanite-dev` in `services/api/keycloak/nanite-realm.json` (backup
first), recreated Keycloak: `FAIL aud contains nanite-api: aud=null`, `1 FAILED`. Restored from the
backup: `cmp` byte-identical. Recreated again: `ALL PASS`.

## Diff and check

Read the whole diff against `feat/api-v0-auth`: only `services/api/compose.yaml` (the `keycloak`
service and its comments) and the new realm file. `pnpm code-check`: exit 0, no diagnostics
(`orchestrator-code-check.log`).

## Review nits (REVIEW-1)

- uid 1000 assumption in the export recipe: moved to the plan's follow-ups (dev-only, documented as
  unverified in `SUMMARY.md`).
- Starting only `keycloak` rather than the whole project: rejected, it is deliberate (shared
  database).
