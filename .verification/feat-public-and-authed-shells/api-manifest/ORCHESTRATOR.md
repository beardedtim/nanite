# Orchestrator verification: api-manifest

Run by the orchestrator in the node's worktree, 2026-12-12, after review round 2. Logs in `orchestrator/`.

- Check: `timeout 900 pnpm code-check` → exit 0, no warnings (`orchestrator/check.log`).
- Step 1 `pnpm --filter @nanite/service-api test:slow` → 5 files, 50 tests passed. PASS (`orchestrator/step1.log`).
- Step 2 verbose `v0.test.ts` → 27 passed, none naming `hello`; the three sub-fallback tests and `/v0/manifest/deeper` 401/404 present. PASS (`orchestrator/step2.log`).
- Step 3 `manifest-demo.mts` → every expected line, byte for byte, including `/v0/hello` → 404. PASS (`orchestrator/step3.log`).
- Step 4 grep `v0/hello` in services → no output, exit 1. PASS.
- Step 5 `red-tests.sh` → 8 restores byte-identical, `== all cases went red and were restored`, exit 0; `git status` shows only the node's changes. PASS (`orchestrator/step5.log`).
- Step 6 `pnpm test:slow` → service-api 50 passed; exit 1 with the one expected failure (`offers no route that no client adapter uses`, `[ 'GET /v0/manifest' ]`). PASS as expected (`orchestrator/step6.log`).
- Step 7 `pnpm code-check` → exit 0. PASS.
- A1 (service part) → PASS. A2 (services part) → PASS.
- Own break: API names the User by `sub` even with `preferred_username` → "answers the Manifest of the user the token belongs to" failed; restored, `cmp` byte-identical (`orchestrator/own-red.log`).
- Diff read in full: `verifyToken.ts`, `routes.ts`, new `manifest/manifest.ts`, `v0.test.ts`. Matches Design 1, plus `/v0/manifest/deeper` (review-1 fix).
