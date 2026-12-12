# Review 1: api-manifest

VERDICT: APPROVE

## Criteria

- A1: PASS. `timeout 600 pnpm --filter @nanite/service-api test:slow` exit 0, `Test Files 5 passed (5)`, `Tests 48 passed (48)`. A verbose run of `test/v0.test.ts` gives 25 passing tests: `answers the Manifest of the user the token belongs to` (200, `toStrictEqual` on `{ user: { id, name: "alice" }, sections: [{ id: "notes" }, { id: "assistant" }] }`), three `names the user by their sub …` cases (missing, empty, not text), 11 `answers 401 to …` and 2 `answers 500 …`, all against `/v0/manifest`. Repo-wide `timeout 900 pnpm test:slow` exits 1. The only failure is the expected one: `packages/adapters` → `offers no route that no client adapter uses`, `expected [ 'GET /v0/manifest' ] to strictly equal []`.
- A2 (partial): PASS. `grep -rn "v0/hello" services --include='*.ts'` gives no output (exit 1). The rest of A2 is outside this node: `packages/adapters/http/httpNotesRepository.contract.test.ts:31` still lists `"GET /v0/hello"` in `unusedOnPurpose`, and HANDOFF.md hands that to `adapters`.

Bar: `pnpm fmt` exit 0 and changed nothing. `pnpm code-check` exit 0. The only "warn" in its log is the `--error-on-warnings` flag itself.

## Findings

No blockers. No should-fix findings.

- nit: `.verification/feat-public-and-authed-shells/api-manifest/red-tests.md:15`. A blank line between rows G and H splits the table, so row H renders as a stray line of pipes and not as a table row. Fix: delete the blank line.
- nit: `.verification/feat-public-and-authed-shells/api-manifest/red-tests.sh`. The script exits 0 even when a bug fails to turn a test red, or when a restore fails (it prints `RESTORE FAILED` and carries on). A rerun that silently stopped proving anything would still look like a success to anyone who checks only the exit code. Fix: track a failure flag and `exit 1` when a case gives `vitest exit=0`, cannot apply its bug, or fails to restore.
- nit: `services/api/test/v0.test.ts:260`. Dropping `/v0/hello/deeper` matches the plan. It also drops the only check that a deeper path under a real route (`/v0/<route>/x`) gives 401 without a token and 404 with one. Adding `/v0/manifest/deeper` would keep that check at no cost. Optional: the plan says to drop the path, not to replace it.

## Checked and sound

- Diff, read in full (3 modified files and the untracked `services/api/src/manifest/manifest.ts`). `User` is `{ id, name }`. `name` is `preferred_username` when that is a non-empty string, else `sub`. A missing, empty or non-string `sub` still gives `undefined`. `manifestFor` returns a fresh object every call (no shared mutable state), with both Sections in order. `/v0/hello` and its comment are gone. Nothing outside `services/api` changed. `tokens.ts` did not need to change, because `claims` and `without` already cover the cases.
- Layering: `manifest.ts` imports only a type from `../auth/verifyToken`, and the service imports no `@nanite/*` package. The Glossary has no Manifest or Section entries yet, which is right: they belong to the `docs` node.
- Consumers of `User`: the only external one is the contract test's `refuseEveryToken`, which returns `undefined` and still type-checks (`code-check` passes).
- Red tests: I ran `red-tests.sh` in a scratch copy of the worktree. All 8 cases (A–H) went red, with the failure counts `red-tests.md` claims (A 7, B/C/D 1 each, F 8, G 2, H 4). Each restore was byte-identical, and `services/api/src` matched the worktree afterwards.
- Manual steps 2, 3 and 4, run as written in the scratch copy: step 2 gives 25 passed with no `hello`. Step 3 printed exactly the lines its Expect lists, including `/v0/hello` → 404 `{"error":"No such route."}`. Step 4 gives `exit=1` with no matches. I also ran steps 1, 6 and 7 directly in the worktree (see Criteria).
- Evidence: every claim in SUMMARY.md matches what I ran. No evidence script or step contains an absolute path outside the repo. `manifest-demo.mts` uses paths relative to its own location. HANDOFF.md gives `adapters` the new route, the wire bodies for 200, 401 and 500, the `User` shape, and the expected contract-test failure. The deviation (a `username` constant with computed keys, to satisfy Biome's naming rule) is sound and follows `testManager.ts`.
