# Orchestrator acceptance: b1-lib

Run by hand in the worktree, 2026-12-12.

| Step | Result | Seen |
| --- | --- | --- |
| Setup | PASS | `pnpm install --frozen-lockfile` exit 0 |
| 1 lib tests | PASS | `Test Files 1 passed`, `Tests 6 passed` |
| 2 lib check:types | PASS | exit 0 |
| 3 source | PASS | `index.ts` exports `err, ok, type Result`; no import in `result.ts` |
| 4a–4c resolve from use-cases, adapters, web | PASS | each prints `file:///…/packages/lib/index.ts`, exit 0 |
| 5 control from services/api | PASS (second run) | `Cannot find package '@nanite/lib'` |
| 6 dependency lines | PASS | `"@nanite/lib": "workspace:*"` in all three |
| 7 ARCH_DIAGRAMS | PASS | `0` |
| 8 declarations-only grep | PASS | no lines, exit 1 |
| 9 code-check | PASS | exit 0; lib 6 tests |

First run: step 5 FAILED as then written (`pnpm exec tsx --eval` from service-api printed the ok
lines, because `pnpm exec` puts `node_modules/.pnpm/node_modules`, where `@nanite/lib` is hoisted,
on `NODE_PATH`). Steps 4 and 5 were rewritten to use ESM `import.meta.resolve` from each package,
which ignores `NODE_PATH`; reviewer round 2 approved.

Break test: made `err` return `{ ok: true, value: error }`; 3 lib tests failed (`err > holds the
error it is given`, narrowing, declared return). Restored, `cmp` identical.

Accepted deviation: the DAG row's grep matches uses of `Result`, so the declarations-only grep is
the check (recorded in the plan's deviations as G6).
