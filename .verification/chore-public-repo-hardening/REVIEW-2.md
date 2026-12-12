# Review round 2: public-repo-hardening (node: whole)

I reviewed `0a46ad4..99718f8`: the fixes in `1c36284` and the evidence in `99718f8`. All probing ran
in a detached scratch worktree at `99718f8`, which I removed afterwards. No tracked file was
modified.

VERDICT: APPROVE

Every round-1 finding is resolved or knowingly accepted. All the criteria I re-ran pass as
written. I found two new nits, and neither blocks.

## Round-1 findings

| # | Severity | Resolution | Re-check |
| - | -------- | ---------- | -------- |
| 1 | blocker | **Resolved.** At `ACCEPTANCE.md:9`, A1's first grep is now single-quoted, and the distinct-refs grep has `--include='*.yml' --include='*.yaml'`. | I ran A1 exactly as written. The unpinned grep printed nothing (rc 1), and `uses: \./` printed nothing. There are 7 `$/.github/actions/setup` uses, checkout appears ×8 and the other four ×1, and the distinct-refs list holds exactly the five SHAs. |
| 2 | should-fix | **Resolved.** The script now splits on `lineBreak = /\r?\n/u` (`check-action-pins.mjs:25,69`). | CRLF with a tag: `w.yml:2 … "actions/checkout@v1"`, exit 1. CRLF with a quoted tag: caught. CRLF with a pinned SHA and a `# v7.0.1` comment: passes (exit 0). My round-1 probe also flips now: the real `ci.yml` converted to CRLF, with one `@v7`, gives `ci.yml:31: "actions/checkout@v7" …`, exit 1. Red test bug 4 reproduces: intact exits 1, broken exits 0 with no output, and the restore is byte-identical. |
| 3 | nit | **Accepted, documented.** The header comment (lines 10–12) now says the script reads lines, not YAML, sees block-style keys only, and leaves flow mappings to GitHub's setting. | I read it. It is accurate. |
| 4 | nit | **Resolved.** The script now uses `readdirSync(..., { withFileTypes: true })`, keeps `isFile()` entries, joins `entry.parentPath`, then sorts. | A directory `weird.yml/` holding `in.yaml` with a tag: the script reads the file inside and reports `weird.yml/in.yaml:2`, exit 1. A lone empty `x.yml/` directory: `No workflow files found …`, exit 1, with no crash. Nested output is still sorted by full path (`a/z.yml`, `b/z.yml`, `top.yml`). The A3 path format is unchanged (`<dir>/workflows/ci.yml:31`). |
| 5 | nit | **Accepted.** No change. It goes to the owner's PR check, along with watching Dependabot's first github-actions run. | This is consistent with `SUMMARY.md` › Unverified and with A13. |

## Criteria re-run this round

| Id | Result | What I saw |
| -- | ------ | ---------- |
| A1 | PASS | As written. See finding 1 above. |
| A2 | PASS | `pnpm -s check:actions` printed nothing. exit 0. |
| A3 | PASS | `<scratch>/gh/workflows/ci.yml:31: "actions/checkout@v7" is not pinned to a full commit SHA`, then `1 action reference(s) …`. exit 1. |
| A4 | PASS | Errors on lines 2, 3 and 4 only, then `3 action reference(s) not pinned to a commit SHA.` exit 1. The new CRLF case and the `weird.yml/` case behave as `criteria.sh` and `MANUAL_TEST_STEPS.md` describe. |
| A5 | PASS | `/nonexistent` and a directory holding only a `.txt` file both print `No workflow files found under …` and exit 1. |
| A8 | PASS | `uvx zizmor@1.33.1 --offline .` reports `No findings to report. Good job!` The script change does not touch any workflow. |
| A14 | PASS | `pnpm fmt` leaves the tree unchanged. `pnpm code-check` exits 0 with no warnings. It runs fmt, lint (267 files), deps (no violations), types, `check:actions` and the tests: 6+34+245+144+41+71+46 = 587, the same as the baseline. |
| A15 | PASS | Imports are still `node:` built-ins only. The header comment grew but still opens with the why. |

The round-1 results for A6, A7 and A9–A17 still hold. This round changed only
`check-action-pins.mjs` and evidence files: `git diff 0a46ad4 99718f8 --stat` shows no other
non-evidence file. A13 stays UNVERIFIED, correctly marked as the owner's step on GitHub.

Red tests: `red-tests.sh` exit 0. All four bugs reproduce as their headings say, and each restore is
byte-identical. `git status` was clean afterwards.

## New findings

### nit: a symlinked YAML file is now skipped silently

`.github/scripts/check-action-pins.mjs:32`. A `Dirent` for a symlink reports `isFile() === false`.
Before this round, the script followed symlinks through `readFileSync`.

Probe: a directory holding a good `ok.yml` and a symlink `link.yml` that points at a file containing
`uses: actions/checkout@v1` exits 0.

Impact today is nil. Every file in `.github` is a regular blob (mode `100644`), and GitHub reads
workflow files from the git tree, not through symlinks. A symlinked composite action would be the
only realistic case.

If wanted, the fix is to keep `entry.isFile() || entry.isSymbolicLink()`, or to `statSync` the
entry.

### nit: `SUMMARY.md` still says "three deliberate bugs"

`.verification/chore-public-repo-hardening/SUMMARY.md`, Claims table. `red-tests.md`,
`red-tests.log` and `MANUAL_TEST_STEPS.md` step 3 now have four bugs. The count in `SUMMARY.md` is
stale.

### Not a finding: lone `\r` line breaks

A file using bare CR line breaks, the old Mac style, still passes unchecked. YAML allows these, but
no editor or git setup in this repo's world produces them, and `prettier --check` would flag such a
file. I mention it only so that nobody mistakes the CRLF fix for full line-break coverage.

## Sound

- The fixes are minimal and stay inside the files the plan names.
- The `withFileTypes` and `parentPath` change keeps the reported path format, the sort order, and
  the fail-closed "no YAML" path.
- The new evidence cases in `criteria.sh` and `red-tests.sh` are rerunnable. They use repo-relative
  paths, `mktemp` and `trap` cleanup.
- `MANUAL_TEST_STEPS.md` covers the new A4 cases and the fourth red test.
