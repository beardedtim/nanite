# Results: feat/api-v0-auth

## Baseline (`00-baseline.log`, `00-baseline-slow.log`) → final (`02-merge-api-v0-auth-*.log`)

| Check                         | Baseline                    | Final                       |
| ----------------------------- | --------------------------- | --------------------------- |
| `pnpm code-check`             | exit 0, 366 tests           | exit 0, 366 tests           |
| `pnpm test:slow` services/api | 23 tests                    | 47 tests                    |
| `pnpm test:slow` adapters     | 20 tests                    | 20 tests                    |

## DAG as it ran

| Node           | Review                          | Orchestrator acceptance           | Merged    |
| -------------- | ------------------------------- | --------------------------------- | --------- |
| `keycloak-dev` | round 1 APPROVE (2 nits)        | 7/7 PASS, red check red, `ORCHESTRATOR.md` | `43b48c8` |
| `api-v0-auth`  | round 1 APPROVE (2 nits, fixed), round 2 APPROVE | 10/10 PASS, red check red, `ORCHESTRATOR.md` | `a164dfc` |

One wave, both nodes in parallel, no edges. After the first merge, the first `code-check` failed on
two browser-test iframe start-up timeouts while another node's checks loaded the machine; the rerun
on a quiet machine passed (`01-merge-keycloak-dev-check.log`).

## Whole-change steps (`MANUAL_TEST_STEPS.md`)

| Step | Result | Evidence |
| ---- | ------ | -------- |
| 1–12 | PASS   | `e2e.cast`, `e2e.log` |
| 13   | PASS   | `02-merge-api-v0-auth-slow.log` (run on `a164dfc`, the same code; not rerun after) |
| 14   | PASS   | `e2e-cleanup.log` |
