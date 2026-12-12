# Review 2: api-manifest

VERDICT: APPROVE

## Criteria

- A1: PASS. `timeout 600 pnpm --filter @nanite/service-api test:slow` exit 0, `Test Files 5 passed (5)`, `Tests 50 passed (50)`. A verbose run of `test/v0.test.ts` gives 27 passed, including `answers 401 to /v0/manifest/deeper without a token, so routes cannot be probed` and `answers 404 to /v0/manifest/deeper with a valid token`. The 200-body, name-fallback, 401 and 500 tests are unchanged from round 1.
- A2 (partial): PASS. Round 2 touched no source, so the round-1 result stands (`grep -rn "v0/hello" services --include='*.ts'` gives no output).

As instructed, I did not rerun `pnpm code-check`. The change since round 1 is one string in a test array and two evidence files.

## Round-1 findings

1. nit, `red-tests.md` blank line between rows G and H: **resolved.** Rows G and H are now adjacent and the table is whole.
2. nit, `red-tests.sh` always exits 0: **resolved.** A `failed` flag is set when a bug cannot be applied, when a case gives `vitest exit=0` (it prints `STAYED GREEN`), or when a restore fails. The script ends with `exit 1` if the flag is set. I checked this in a `mktemp -d` copy:
   - The script as shipped: all 8 cases went red, each restore was byte-identical, it ended `== all cases went red and were restored`, and it exited 0.
   - A copy with one no-op bug added: it printed `STAYED GREEN` and then `== FAILED`, the message on the `exit 1` branch.
3. nit, `v0.test.ts` lost the deeper-path check: **resolved.** `services/api/test/v0.test.ts:260` now lists `/v0/manifest/deeper`. Probe: registering the route as `/manifest/*` turns `answers 404 to /v0/manifest/deeper with a valid token` red (1 failed, 26 passed). After the probe, the copy's `services/api/src` was identical to the worktree's.

## New findings

None.

## Checked and sound

- SUMMARY.md, criteria.md, MANUAL_TEST_STEPS.md (steps 1, 2 and 6) and the logs all carry the new counts: 50 tests in total, 27 in `v0.test.ts`. SUMMARY.md records the change from the plan's "drops `/v0/hello/deeper`" as a fix from round 1, with its reason. Keeping a deeper-path check does not narrow anything a later node needs.
- `git status`: same file set as round 1, with no stray backups. I deleted the scratch copy, and no process I started is still running.
