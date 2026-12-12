# Criteria: api-manifest

| Id | Check run | What I saw | Result |
| -- | --------- | ---------- | ------ |
| A1 | `pnpm --filter @nanite/service-api test:slow` | `Tests 50 passed (50)`, exit 0. Verbose run of `test/v0.test.ts` (27 passed) shows: `answers the Manifest of the user the token belongs to` (asserts 200 and `{ user: { id, name: "alice" }, sections: [{ id: "notes" }, { id: "assistant" }] }`); `names the user by their sub when the token has no preferred_username` / `an empty preferred_username` / `a preferred_username that is not text`; 11 `answers 401 to …` and 2 `answers 500 …` against `/v0/manifest`; unknown paths `/v0`, `/v0/nowhere`, `/v0/manifest/deeper` give 401 without a token and 404 with one. Evidence: `a1-service-api-test-slow.log`, 5 clean repeat runs in `repeat-runs.log`. | PASS |
| A1 (repo-wide, expected fail) | `pnpm test:slow` | services/api 50 passed; packages/adapters 1 failed, 22 passed: `offers no route that no client adapter uses` → `expected [ 'GET /v0/manifest' ] to strictly equal []`. Expected per dispatch: the `adapters` node fixes it. Evidence: `repo-test-slow.log`. | EXPECTED FAIL |
| A2 (partial: services) | `grep -rn "v0/hello" services --include=*.ts` | no output, grep exit 1. Evidence: `a2-grep.log`. | PASS |
