# Criteria (builder's run, before review)

Run with `criteria.sh` → `criteria.log`, plus `check.log` and `test-slow.log`.

| Id | Result | Seen |
| -- | ------ | ---- |
| A1 | PASS | no unpinned or `./` uses; 7 `$/` setup uses; checkout ×8, others ×1; exactly five distinct SHAs |
| A2 | PASS | `exit=0`, no output |
| A3 | PASS | `<tmp>/gh/workflows/ci.yml:31: "actions/checkout@v7" is not pinned…`, `1 action reference(s)…`, exit 1 |
| A4 | PASS | lines 2, 3, 4 only; `3 action reference(s)…`; exit 1 (`./local`, `$/local`, quoted SHA, comment pass) |
| A5 | PASS | `No workflow files found under /nonexistent.` exit 1; same for an empty dir |
| A6 | PASS | `code-check exit=1` with the pin error; `ci.yml` restored byte-identical |
| A7 | PASS | `needs: [fmt, lint, deps, types, test, test-slow, actions, zizmor]`; 8 = 8 |
| A8 | PASS | `No findings to report. Good job!`, exit 0; all three files `completed` |
| A9 | PASS | `github-actions=1 npm=1 default-days-7=2`, both groups, `/.github/actions/*` |
| A10 | PASS | `minimumReleaseAge: 10080`, install exit 0, no lockfile diff |
| A11 | PASS | 1/1/1/0 matches, last rule `/.github/CODEOWNERS` |
| A12 | PASS | 1 advisory link, no email, four sections |
| A13 | UNVERIFIED | needs a push and GitHub; owner's step |
| A14 | PASS | `pnpm fmt` no change; `code-check` exit 0, 587 tests as baseline, no warnings; `test:slow` exit 0, 70 tests |
| A15 | PASS | read: `node:` imports only, header comment, `check:actions` before `test`, Biome override has `.github/scripts/**/*.mjs` |
| A16 | PASS | read: job names, shapes, timeouts, zizmor inputs, header sentence, CODING_WORKFLOW exception, pnpm and dependabot comments |
| A17 | PASS | see `git diff --stat main...HEAD` in SUMMARY.md |
