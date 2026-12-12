# Review round 1: public-repo-hardening (node: whole)

Reviewed `git diff main...chore/public-repo-hardening` at `0a46ad4`. All probes ran in a detached
scratch worktree, which has since been removed. No tracked file was modified.

VERDICT: CHANGES REQUESTED

The implementation is sound. Every behaviour the plan asks for is there and works. The blocker is in
`ACCEPTANCE.md`: A1's check, run exactly as written, prints output, so it fails. The builder's
`criteria.sh` quietly runs a corrected version and records PASS. The fix is to the acceptance text,
not to the code. One should-fix in the pin script: it passes CRLF files without checking them.

## Criteria

| Id | Result | What I saw |
| -- | ------ | ---------- |
| A1 | **FAIL as written** (behaviour PASS) | See blocker 1. (a) The first grep as written prints all 7 `- uses: $/.github/actions/setup` lines (ci.yml:34,45,56,67,78,103,115). (b) The distinct-refs grep returns 6 refs, not 5: it also prints `` actions/checkout@v7` `` from the comment at `.github/scripts/check-action-pins.mjs:3`. With the pattern single-quoted and `--include='*.y*ml'` (as `criteria.sh` does it), there is no unpinned output. `grep -rn "uses: \./"` finds nothing, there are 7 `$/` setup uses, the five pinned strings appear (checkout ×8, the others ×1), and there are exactly five distinct SHAs. |
| A2 | PASS | `pnpm check:actions` exit 0. The script printed nothing; pnpm printed only its own banner. |
| A3 | PASS | `<scratch>/gh/workflows/ci.yml:31: "actions/checkout@v7" is not pinned to a full commit SHA`, then `1 action reference(s) not pinned to a commit SHA.`, exit 1. |
| A4 | PASS | Error lines for x.yml:2, 3 and 4 only, then `3 action reference(s) not pinned to a commit SHA.`, exit 1. `./local`, `$/local`, the quoted SHA and the comment line all pass. |
| A5 | PASS | `/nonexistent` gives `No workflow files found under /nonexistent.` and exit 1. A directory holding only a `.txt` file gives the same message and exit 1. |
| A6 | PASS | Tag pin in the real ci.yml: `pnpm code-check` exit 1, ending at `ci.yml:31 … not pinned`. fmt, lint, deps and types passed first. Restore checked with `cmp`. |
| A7 | PASS | `needs: [fmt, lint, deps, types, test, test-slow, actions, zizmor]`. `persist-credentials: false` 8 = `actions/checkout@` 8. |
| A8 | PASS | `uvx zizmor@1.33.1 --offline .` gives `No findings to report. Good job!`, exit 0. With `-v`, it reports `completed` for `setup/action.yml`, `dependabot.yml` and `ci.yml`. |
| A9 | PASS | github-actions ×1 (l.12), npm ×1 (l.27), `/.github/actions/*` (l.15), `default-days: 7` ×2, groups `actions` (l.21) and `npm-minor-and-patch` (l.34). zizmor made no `dependabot-*` finding. |
| A10 | PASS | Line 7 reads `minimumReleaseAge: 10080`. `pnpm install --frozen-lockfile` exit 0. `git diff --stat pnpm-lock.yaml` is empty. |
| A11 | PASS | Match counts 1/1/1 for the three owner lines, 0 for `^/package\.json`. The last rule is `/.github/CODEOWNERS @beardedtim`. |
| A12 | PASS | 1 advisory link, no email match. The four sections are there: supported versions, how to report, what to expect, scope. |
| A13 | UNVERIFIED (correctly marked) | `criteria.md`, `SUMMARY.md` › Unverified and `MANUAL_TEST_STEPS.md` › Not covered all mark it as the owner's step on GitHub. |
| A14 | PASS | `pnpm fmt` exit 0 and the tree is unchanged. `pnpm code-check` exit 0 with no warnings, and `check:actions` runs between `check:types` and `test`. Tests: lib 6, components 34, use-cases 245, adapters 144, widgets 41, features 71, web 46 = 587. `pnpm test:slow` exit 0 (api 47, adapters 23). |
| A15 | PASS | Imports are `node:fs`, `node:path` and `node:process` only. The file opens with a why-comment. `check:actions` exists, and `code-check` runs fmt, lint, deps, types, actions, test in that order. The Biome override includes `.github/scripts/**/*.mjs`. |
| A16 | PASS | `actions` job: the planned name, checkout + setup + `pnpm check:actions`, 10 min. `zizmor` job: the planned name, checkout only, `advanced-security: false`, `annotations: true`, 10 min. The ci.yml header sentence, the CODING_WORKFLOW.md exception (plan wording), the pnpm comment naming `minimumReleaseAgeExclude`, and the dependabot top comment are all there. |
| A17 | PASS | Outside `.verification/`, only the 10 planned files changed. The lockfile diff is empty. No dependency versions changed. |

## Findings

### 1. blocker: A1's check as written fails, and the evidence records PASS for a different command

`.verification/chore-public-repo-hardening/ACCEPTANCE.md:9` (A1).

- **(a) The `$` is read as an anchor.** In `grep -vE "uses: (\./|\$/)|…"`, the shell turns `\$` into `$` inside double quotes. grep then reads `$` as an end-of-line anchor in ERE, so `$/` never matches a literal `$/`. Running the command as written prints the 7 `$/.github/actions/setup` lines, where "no output" is required.
- **(b) The distinct-refs grep also scans the script.** `grep -rhoE "(actions/(checkout|…))@[^ ]+" .github` has no `--include`, so it reads `.github/scripts/check-action-pins.mjs:3` and returns `` actions/checkout@v7` `` as a sixth ref. The check requires exactly five.

`criteria.sh` single-quotes the pattern and adds `--include='*.yml' --include='*.yaml'`, which fixes both. But `ACCEPTANCE.md` was never updated, so `criteria.md`'s "A1 PASS" was earned by a different command from the one the criterion states.

**Failure scenario:** the orchestrator, or the owner, accepts the node by running A1 as written and sees 7 unexpected lines plus a sixth ref.

**Fix:** edit A1's check in `ACCEPTANCE.md` to match `criteria.sh`. Single-quote the pattern, or write `[$]/`, and add the `--include` flags to the distinct-refs grep. No code change is needed. Rewording the script comment would also clear (b), but fixing the check is the honest fix.

### 2. should-fix: the pin check skips every line of a CRLF file

`.github/scripts/check-action-pins.mjs:64` (`.split("\n")`), together with line 16 (`usesLine`, whose `.*$` has no `m` flag).

After a split on `\n`, every line of a CRLF file ends in `\r`. `.` does not match `\r`, and `$` only matches at the end of the string, so `usesLine` never matches and the whole file is skipped.

**Probe:** I converted a copy of `ci.yml` to CRLF and changed one checkout to `@v7`. `node .github/scripts/check-action-pins.mjs` exited 0 with no output: a false negative. A plain `printf "steps:\r\n  - uses: actions/checkout@v1\r\n"` file also exits 0.

**Mitigation today:** `prettier --check` flags a CRLF `ci.yml` (exit 1), so `code-check` and the CI `fmt` job still turn `gate` red. But the `actions` CI job and `pnpm check:actions` on their own report green, and the script's guarantee depends on a different tool.

**Fix:** use `.split(/\r?\n/u)`.

### 3. nit: some valid YAML forms of `uses:` are not seen (false negatives)

`.github/scripts/check-action-pins.mjs:16`. Each of these exited 0 in my probes:

- a flow mapping, `- { uses: actions/checkout@v1 }`
- a quoted key, `- "uses": actions/checkout@v1`
- a space before the colon, `- uses : actions/checkout@v1`
- a nested sequence, `- - uses: …`

All are rare in real workflows, and GitHub's SHA-pinning setting catches them after a push. A line-based checker accepts this trade-off. It is worth one sentence in the header comment ("block-style `uses:` keys only"), so nobody assumes it parses YAML.

### 4. nit: a directory whose name ends in `.yml` crashes the script

`.github/scripts/check-action-pins.mjs:26-29`. The `recursive` `readdirSync` returns directory names too. A directory named `weird.yml` passes the `yamlFile` filter, and `readFileSync` then throws `EISDIR` with a Node stack trace. It fails closed (exit 1), so this is cosmetic. Filtering with `withFileTypes` or `statSync().isFile()` would fix it.

### 5. nit (for A13, no change needed): `$/` is unverified on GitHub and in Dependabot

Neither GitHub's acceptance of `uses: $/…` nor Dependabot's handling of it can be checked here, and `$/` is newer than my own knowledge. One supporting sign: zizmor 1.33.1 parsed it without an error or finding. SUMMARY and MANUAL_TEST_STEPS already list GitHub's acceptance as unverified. When the owner checks the PR, they should also look at the Dependabot run for the `github-actions` ecosystem, to see whether `$/` uses cause a config or parse error.

## Things probed and found sound

- **Pin-script parsing** (beyond the A3–A5 cases), all as intended:
  - single-quoted SHA and tag values
  - `# v7` trailing comments, and a `#` inside a value with no space before it, which is not stripped and so correctly fails
  - a SHA hidden in a trailing comment (`@v1 #@<sha>`, `@v1\t# x@<sha>`, `"…@v1" # "x@<sha>"`), each correctly rejected
  - a `- name:` item followed by an indented `uses:`
  - a job-level reusable workflow at `@main`, which is rejected
  - `docker://`, which is rejected
  - aliases (`*a`), block scalars (`>-`) and a value on the next line, all rejected, which fails closed
  - a UTF-8 BOM, still caught
  - a `uses:` line inside a `run: |` block, which is a false positive and fails closed
- **No false negative on this repo's real files:** every `uses:` in `ci.yml` and `setup/action.yml` is block-style, LF, and one per line.
- **CODEOWNERS semantics:**
  - `package.json` with no slash matches at any depth (gitignore rules, the same as the existing `AGENTS.md` line).
  - No later pattern overrides `/SECURITY.md`, `/pnpm-lock.yaml` or `package.json`.
  - `/.github/` still covers `dependabot.yml` and `scripts/`.
  - The self-protecting entry stays last.
- **Dependabot keys:** `version: 2`, `directories` with a glob, `schedule.interval`, `cooldown.default-days`, `groups.<name>.patterns`, `group-by: dependency-name` and `update-types` all match the documented schema. zizmor collected the file with no `dependabot-*` finding. Final validation is A13's job.
- **zizmor job:** read-only. It inherits top-level `contents: read`, does not persist credentials, and leaves `token` at its default. `advanced-security: false` means no `security-events: write` is needed.
- **Red tests:** I reproduced all three with `red-tests.sh`. Output matched `red-tests.log`, and each restore was byte-identical.
- **Manual test steps:**
  - Step 1 ran as written: `exit=0`.
  - Step 2 (`criteria.sh`) exit 0. Its output matches `criteria.log` except for one line. The log has an `M  .github/workflows/ci.yml` status line from the builder's staged, pre-commit tree; on a clean tree that line is absent, as step 2 says.
  - Step 3 (`red-tests.sh`) ran as written.
  - Steps 4 and 5 match my A14 runs.
- **Evidence:** the scripts use repo-relative paths, `mktemp` and `trap` cleanup. Absolute paths appear only in captured logs. The SUMMARY claims match the evidence, apart from finding 1.
- **Scope:** nothing out of scope changed. There are no GitHub-settings edits, no zizmor in `code-check`, no version bumps and no Vitest suite.
