# Run log: public-repo-hardening

## Repo profile

- Default branch: `main` (HEAD = origin/main = 59ce3163909e78126bbda5bdfd535da4719ae064)
- Branch naming: `feat/`, `chore/`, `fix/`, `refactor/`; the plan names `chore/public-repo-hardening`
- Install: `pnpm install --frozen-lockfile`
- Check: `pnpm fmt` then `pnpm code-check` (exit 0, no warnings); `pnpm test:slow` (Docker)
- Dev server: none needed (no app change)
- Test runner: Vitest (`pnpm test`, `pnpm test:slow`)
- Evidence folder: `.verification/chore-public-repo-hardening/`
- Sign-off: `By: Agent 47 (session-f9238871)`
- Running inside the sandbox (NANITE_SANDBOX=1), so sandbox-plan is not needed.

## Events

- 2026-12-12T21:10:23Z Vetted plan revision 4. No stop conditions. Gaps filled by convention: none so far.
- 2026-12-12T21:10:23Z Cut `chore/public-repo-hardening` from main.
- 2026-12-12T21:12:30Z Baseline on main: `pnpm code-check` exit 0 (587 fast tests: lib 6, components 34, use-cases 245, adapters 144, widgets 41, features 71, web 46); `pnpm test:slow` exit 0 (api 47, adapters 23). No failures present.
- 2026-12-12T21:12:30Z zizmor 1.33.1 --offline on main: 21 findings, exit 14: unpinned-uses ×9, artipacked ×6, self-repository ×6 (zizmor-baseline-main.log). self-repository is not predicted by the plan and its fix (`uses: $/...`) contradicts Design ("Local ./.github/actions/setup is unchanged"), the pin check's local rule and Done when 1 and 4. STOP and asked the owner.
- 2026-12-12T21:12:30Z Owner answered: switch to `$/`. The 6 local uses become `$/.github/actions/setup`; the pin check accepts `./` and `$/` as local; Done when 1 and 4 widen to accept `$/`, and check 4 gains a passing `$/local` case.
- 2026-12-12T21:12:30Z Path: light. ~10 files, a few hundred lines; the zizmor piece needs the other three, so little runs in parallel.
- 2026-12-12T21:15:43Z Built all pieces on the feature branch. First lint run: noShadow (param `dir`) and noUselessUndefined in the pin check; renamed to `root`, return `null`. Lint clean after.
- 2026-12-12T21:15:43Z zizmor 1.33.1 --offline after the change: no findings (unpinned-uses fixed by pins, artipacked by persist-credentials: false, self-repository by `$/`). No suppressions; no `.github/zizmor.yml`.
- 2026-12-12T21:15:43Z criteria.sh: A1–A12 as expected. red-tests.sh: three deliberate bugs each noticed, file restored byte-identical.
- 2026-12-12T21:15:43Z `pnpm code-check` exit 0 (587 tests, = baseline), `pnpm test:slow` exit 0 (70, = baseline).
- 2026-12-12T21:15:58Z Committed the build (0a46ad4). Dispatching one reviewer (round 1).
- 2026-12-12T21:20:56Z Review round 1: CHANGES REQUESTED. Decisions: (1) blocker, A1 check as written broken by `\$` in double quotes and a missing --include: fixed the check text in ACCEPTANCE.md to match criteria.sh; ran it verbatim, no output, five refs. (2) should-fix, CRLF files skipped: fixed, split on /\r?\n/u, CRLF case added to criteria.sh and a red test. (3) nit, flow-mapping forms unseen: header comment now says it reads block-style keys only. (4) nit, a directory named *.yml crashes: fixed with withFileTypes + isFile, case added to criteria.sh. (5) nit, `$/` on GitHub/Dependabot unverified: no change; goes in the report's owner checks.
- 2026-12-12T21:24:10Z Review round 2: APPROVE, two nits. Symlinked YAML skipped since the round-1 isFile() fix: fixed (isFile || isSymbolicLink), symlink case added to criteria.sh, broken by hand and restored with cmp. SUMMARY's stale 'three bugs': fixed. Lone-\\r line breaks: noted, not changed (nothing produces them; prettier flags them). Code changed after APPROVE, so sent back for a short round 3.
- 2026-12-12T21:26:23Z Review round 3: APPROVE. Its nit (the symlink red test had no step in red-tests.sh) fixed as evidence only: bug 5 added.
- 2026-12-12T21:26:23Z Final verification on 1cbcba5, no worktrees: pnpm fmt no change; code-check exit 0 (587); test:slow exit 0 (70); criteria.sh exit 0, A1–A12 as expected; red-tests.sh all five bugs noticed, restores byte-identical; diff vs main = 10 planned files, lockfile untouched. A13 UNVERIFIED (needs GitHub).
