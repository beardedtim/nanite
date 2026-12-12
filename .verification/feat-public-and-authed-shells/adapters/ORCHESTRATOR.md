# Orchestrator verification: adapters

Run by the orchestrator in the node's worktree, 2026-12-12, after review round 2, alone (no other
Vitest run). Logs in `orchestrator/`.

- Check: `timeout 900 pnpm code-check` → exit 0, no warnings; adapters 164, others at baseline, use-cases 268 (`orchestrator/check.log`).
- Step 1 demo → every expected line (HTTP with token / trailing slashes / no token / refused token; OIDC five cases; in-memory default, currentUser, holding, release, succeed, calls). PASS (`step1.log`).
- Step 2 grep `v0/hello` → no output, exit 1. A2 PASS.
- Step 3 `pnpm --filter @nanite/adapters test` → 14 files, 164 passed. A6, A22 PASS (`step3.log`).
- Step 4 `pnpm test:slow` → exit 0; api 50; adapters 3 files, 37 passed. A3, A23 PASS (`step4.log`).
- Step 5 verbose contract run → 37 passed, every named test present (`step5.log`).
- Step 6 `a4-route-probes.sh` → `GET /v0/unused` fails with `expected [ 'GET /v0/unused' ] to strictly equal []`; `/v0/manifests` fails with "the client uses a route the API does not offer: GET /v0/manifests"; both restores `cmp identical`; exit 0. A4 PASS (`step6.log`).
- Step 7 `red-tests.sh` → red 28, not red or not restored 0, exit 0 (`step7.log`).
- Step 8 `repeat-runs.sh` → failed runs 0, exit 0 (`step8.log`).
- Step 9 `section-list-probe.sh` → TS2322 at `shared/sectionIds.ts(15,14)` naming `"calendar"`, TS2769/TS2322 in both adapters, `check:types exit=1`, restore `cmp identical`. PASS (`step9.log`).
- Step 10 `pnpm code-check` → exit 0. PASS.
- Own break: `createOidcAccessToken` returns an expired User's token → "resolves undefined when the stored User's token has expired" failed; restored byte-identical (`own-red.log`).
- Diff read in full: matches Design 3 and the plan's contract-test layout; deviations 1–8 accepted (see LOG.md). `git status` after all runs shows only the node's files.
