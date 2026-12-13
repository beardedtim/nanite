# Manual test steps: public repo hardening

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/chore-public-repo-hardening/evidence.tar.xz -C .verification/chore-public-repo-hardening`.

## Setup

From the repo root, on branch `chore/public-repo-hardening`, with Node 24, pnpm 10.28 and `uv`
installed, and Docker running (for step 5):

```sh
pnpm install --frozen-lockfile
```

## Steps

1. `pnpm -s check:actions; echo "exit=$?"`
   **Expect:** only `exit=0`. (evidence: `criteria.log`, A2)
2. `bash .verification/chore-public-repo-hardening/criteria.sh`
   **Expect:** exits 0 and prints, per section:
   - A1: nothing under the two "expect nothing" lines; `7` self-repository uses; checkout ×8 and the
     other four refs ×1; the distinct-refs list is exactly those five SHAs.
   - A2: `exit=0`.
   - A3: `<tmp>/gh/workflows/ci.yml:31: "actions/checkout@v7" is not pinned to a full commit SHA`,
     `1 action reference(s) not pinned to a commit SHA.`, `exit=1`.
   - A4: three error lines (lines 2, 3, 4 of `cases.yml`), `3 action reference(s) not pinned to a
     commit SHA.`, `exit=1`.
     Then the CRLF case: one `crlf.yml:2` error, `exit=1`; and the `weird.yml` directory case:
     no output, `exit=0`; and the symlink case: one `link.yml:2` error, `exit=1`.
   - A5: `No workflow files found under /nonexistent.` `exit=1`, and the same for an empty dir.
   - A6: `code-check exit=1`, the `ci.yml:31` pin error, then `ci.yml restored, byte-identical`, and
     no `git status` line for `ci.yml` (on a clean tree).
   - A7: the `needs:` line ends `actions, zizmor]`; `persist-credentials: false = 8, checkout steps = 8`.
   - A8: `No findings to report. Good job!`, `exit=0`, and `completed` lines for
     `setup/action.yml`, `dependabot.yml` and `ci.yml`.
   - A9: `github-actions=1 npm=1 default-days-7=2`, with the `actions:` and
     `npm-minor-and-patch:` group lines.
   - A10: `minimumReleaseAge: 10080`, `install exit=0`, nothing under the lockfile diff line.
   - A11: `1 matches` for the three owner lines, `0 matches: ^/package\.json`, last rule line
     `/.github/CODEOWNERS         @beardedtim`.
   - A12: `advisory links: 1`, nothing under the email line, four `##` sections.
     (evidence: `criteria.log`)
3. `bash .verification/chore-public-repo-hardening/red-tests.sh`
   **Expect:** each of the five bugs changes the output as its heading says, then
   `restored, byte-identical`; `git status --short .github/scripts` shows no change afterwards.
   (evidence: `red-tests.log`)
4. `pnpm fmt && git status --short`, then `pnpm code-check; echo "exit=$?"`
   **Expect:** no file changed by `pnpm fmt`; `code-check` runs `pnpm check:actions` between
   `check:types` and `test`, and ends `exit=0` with no warnings. (evidence: `check.log`)
5. `pnpm test:slow; echo "exit=$?"`
   **Expect:** `exit=0`; api 47 and adapters 23 tests pass. (evidence: `test-slow.log`)

## Not covered

- CI on GitHub (the `Action pins (check:actions)`, `Workflow audit (zizmor)` and `gate` checks,
  zizmor's online audits, whether GitHub accepts the `$/` self-repository syntax and the nested
  `github/codeql-action` reference) and Dependabot's own config validation. The sandbox cannot push;
  the owner checks these on the PR and after merge.
