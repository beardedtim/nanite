# Orchestrator verification: `uuidv7-ids`

Reviews: `REVIEW-1.md` (CHANGES REQUESTED: one should-fix in the manual step, one nit), `REVIEW-2.md`
(APPROVE). Both findings were fixed by the implementer.

## Manual steps (run by the orchestrator, exactly as written; output in `orchestrator/manual-steps.log`)

1. `node .verification/feat-api-service/uuidv7-ids/draw-ids.mjs; echo exit=$?` — **PASS**. Five IDs
   tagged `uuidv7`, e.g. `01a25e55-58bd-7d2f-818b-07f9497084f7`; each third group starts with `7`; the
   first two groups grow `01a25e55-58bd` → `01a25e55-58d1`; `sorted equals drawn: true`; `exit=0`.
2. `cd packages/adapters && pnpm exec vitest run system/ids.test.ts` — **PASS**. `Tests  3 passed (3)`.

## Diff

Read in full against `feat/api-service`: only `packages/adapters/system/ids.ts` and `ids.test.ts`
change, plus this evidence folder. No dependency change.

## Own break

Put 12 random hex digits in place of the timestamp in `ids.ts`. `ids.test.ts`: 2 failed, 1 passed
("starts with the millisecond it was drawn in", "sorts IDs drawn in later milliseconds after earlier
ones"). Log: `orchestrator/red-orchestrator.log`. Restored from a backup; `cmp` showed the file
byte-identical.

## Check command

`timeout 600 pnpm code-check`: exit 0, no diagnostics (`orchestrator-code-check.log`). Tests:
use-cases 133, components 34, adapters 67 (baseline 65), widgets 39, features 60, apps/web 33.
`pnpm test:slow` does not exist on the feature branch yet (plan deviation 3).
