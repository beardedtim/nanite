# Orchestrator acceptance: api-v0-auth

Run by the orchestrator in `.worktrees/api-v0-auth`, as `MANUAL_TEST_STEPS.md` writes them (API on
5201, `OIDC_ISSUER` on 5209 where nothing listens). Output: `orchestrator-steps.log`.

| Step | Result | What I saw |
| ---- | ------ | ---------- |
| Setup | PASS | database `Healthy`; `5209 is free`; token starts `eyJ`; `Listening on http://localhost:5201` |
| 1. no header | PASS | `401`, `{"error":"Sign in to use the API."}`, nothing logged |
| 2. `Basic` scheme | PASS | `401`, same body |
| 3. `Bearer not.a.token` | PASS | `401`, same body, nothing logged |
| 4. well-formed token, key set unreachable | PASS | `500`, `{"error":"Something went wrong."}`; log `Request failed: TypeError: fetch failed` … `ECONNREFUSED 127.0.0.1:5209` |
| 5. `bearer` (lowercase) | PASS | `500` and a second `ECONNREFUSED` log line |
| 6. `/v0/nowhere` | PASS | `401`, `{"error":"Sign in to use the API."}` |
| 7. `/notes` | PASS | `200`, `[]` |
| 8. `/nowhere` | PASS | `404`, `{"error":"No such route."}` |
| 9. `OIDC_ISSUER=not-a-url` | PASS | `The environment is not a valid config:` / `✖ OIDC_ISSUER must be a URL.`; nothing on 5201 |
| 10. `pnpm test:slow` | PASS | exit 0; services/api 5 files, 47 passed; adapters 20 passed (`orchestrator-test-slow.log`) |

## Red check of my own

`services/api/src/auth/authedRoutes.ts`: `if (user === undefined)` → `if (token === undefined)`, so a
token the checker refuses is let through. `vitest run test/v0.test.ts`: `Tests 8 failed | 16 passed
(24)`, every refused-token 401 case. Restored from backup: `cmp` byte-identical.

## Diff and check

Read the whole diff against the node's base (`f86bed9`): only the files in its `DAG.md` row, plus
evidence. Both review rounds' nits fixed (`REVIEW-2.md`: APPROVE). `pnpm code-check`: exit 0, no
diagnostics (`orchestrator-code-check.log`).
