# The public repo's CI and dependencies are locked down

**Done, with gaps.** Every GitHub Action is now pinned to an exact commit, and a new local check
(`pnpm check:actions`, part of `pnpm code-check`) fails if one isn't. Dependabot proposes weekly
updates after a 7-day wait, and pnpm refuses packages less than 7 days old. There is a security
policy, and you now own every `package.json` and the lockfile. Everything I could run here works.
The gap is what only GitHub can show: whether the new CI jobs go green on the PR. That needs you to
push the branch and add `zizmorcore/zizmor-action` to the allowed-actions list first.

## What changed

- **Actions are pinned by commit.** For example, `actions/checkout@v7` is now
  `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`. Each pin is the same commit
  the old tag pointed to, so CI behaves as before. This should also fix the CI failure your "require
  SHA pinning" setting causes on every PR.
- **A pin check runs locally and in CI.** `pnpm check:actions` prints nothing when all is well. On a
  tag pin it prints, for example:
  `.github/workflows/ci.yml:31: "actions/checkout@v7" is not pinned to a full commit SHA`, then
  `1 action reference(s) not pinned to a commit SHA.` It also runs as a new CI job, "Action pins
  (check:actions)", which the `gate` job needs.
- **A workflow security audit runs in CI only.** zizmor is a tool that audits GitHub workflows. It
  runs in a new job, "Workflow audit (zizmor)", which `gate` also needs. It is the one check not in
  `code-check`, and `CODING_WORKFLOW.md` and the top of `ci.yml` now say why.
- **The setup action is now `$/.github/actions/setup`, not `./.github/actions/setup`.** This was
  your call mid-run (see "How it went"). The `$/` form loads the action from the workflow's own
  commit, so nothing a previous step writes to disk can swap it out.
- **Checkouts no longer leave the GitHub token on disk.** Every checkout sets
  `persist-credentials: false`. No job pushes, so nothing needs the token.
- **Dependabot** (`.github/dependabot.yml`) opens weekly PRs. Actions updates come in one group.
  npm minor and patch updates come in another, and each npm major update gets its own PR. Nothing
  newer than 7 days is proposed.
- **pnpm waits 7 days too.** `pnpm-workspace.yaml` now has `minimumReleaseAge: 10080`. A comment
  there explains how to let an urgent fix through (`minimumReleaseAgeExclude`).
- **`SECURITY.md`** asks people to report through GitHub's private vulnerability reporting, gives no
  email address, promises no response time, and counts prompt injection against the repo's agents
  as in scope.
- **CODEOWNERS** now needs your review for every `package.json` at any depth, for `pnpm-lock.yaml`
  and for `SECURITY.md`.

## How I know it works

All of this I ran myself, on the final version:

- **Pins:** a search of `.github` for any `uses:` that is neither local nor a 40-character SHA with
  a version comment found nothing. The only refs for the five actions are the five expected SHAs.
  **Works.**
- **Pin check on the repo:** `pnpm check:actions` printed nothing and exited 0. **Works.**
- **Pin check catches bad refs:** it catches a tag pin, a short SHA (`@3d3c42e`), a branch
  (`@main`) and a reusable workflow at `@v1`. It lets through `./local`, `$/local`, a quoted full
  SHA and a commented-out line. It also catches Windows line endings and symlinked files, and on a
  missing folder it says `No workflow files found under /nonexistent.` and fails. **Works.**
- **`code-check` runs it:** with `@v7` put back into the real `ci.yml`, `pnpm code-check` failed on
  that line. The file was then restored byte for byte. **Works.**
- **CI wiring:** the `gate` line reads
  `needs: [fmt, lint, deps, types, test, test-slow, actions, zizmor]`. All 8 checkouts drop the
  token. **Works** as written. Not run on GitHub (see below).
- **zizmor:** before the change, zizmor 1.33.1 (the version the action locks) found 21 problems.
  After it, it printed `No findings to report. Good job!`, having read `ci.yml`, the setup action
  and `dependabot.yml`. Nothing is suppressed. **Works**, offline only.
- **Dependabot config:** both ecosystems are there, each with a 7-day cooldown and its group.
  **Works**, as far as a local read goes. GitHub validates it only after merge.
- **pnpm wait:** `minimumReleaseAge: 10080` is set, `pnpm install --frozen-lockfile` succeeded, and
  the lockfile didn't change. **Works.**
- **CODEOWNERS and `SECURITY.md`:** the three new owner lines are present, the old `/package.json`
  line is gone, the CODEOWNERS self-entry is still last, the security link is there and there is no
  email. **Works.**
- **I broke the pin check five ways on purpose**, to make sure its checks notice: accepting short
  SHAs, not stripping the `# v7.0.1` comment, dropping the missing-folder guard, splitting only on
  `\n`, and skipping symlinks. Each break changed the output, and the file was restored byte for
  byte each time.

The project's checks (format, lint, import layers, types, the pin check and all tests) pass: 587
fast tests and 70 slow (Docker) tests, the same as before the change, with no warnings.

## What you should check yourself

1. **Add `zizmorcore/zizmor-action` to the repo's allowed-actions list** (Settings → Actions →
   General), then push `chore/public-repo-hardening` and open the PR. The sandbox can't push.
   Expect "Action pins (check:actions)", "Workflow audit (zizmor)" and `gate` to go green.
2. **Watch whether GitHub accepts `uses: $/.github/actions/setup`.** I couldn't test it here. If a
   job fails with a parse or "not found" error on that line, tell me the message.
3. **Watch the zizmor job's online checks.** They didn't run here (the sandbox runs zizmor
   offline). If it reports something new, it shows inline on the PR.
4. **If GitHub refuses the nested `github/codeql-action` reference** inside the zizmor action,
   report the exact message. The plan says not to work around it in the workflow.
5. **After merge, open Insights → Dependency graph → Dependabot.** Both ecosystems should be listed
   with no configuration error. On the first actions-update run, check that the `$/` lines don't
   cause an error.
6. **Read `SECURITY.md`** (about 20 lines) to see whether its wording is what you want, and turn on
   private vulnerability reporting so its link works.

## Choices I made for you

- **`$/` instead of `./` for the setup action:** you chose this when I asked. To go with it, the pin
  check treats both forms as local.
- **Symlinked workflow files are checked, not skipped**, so a linked file with a tag pin still
  fails. A symlink that points nowhere, or to a folder, makes the check fail too. For a security
  check, failing loudly is safer than skipping silently.
- **The pin check reads lines, not full YAML.** It sees `uses: x` and `- uses: x`, the only forms
  this repo uses, but not the rare `{ uses: x }` style. Its opening comment says so, and GitHub's
  own pinning setting still catches that style.
- **The comments I wrote** in `CODEOWNERS`, `dependabot.yml`, `pnpm-workspace.yaml` and the top of
  `ci.yml` are worded by me, following the plan's intent.

## How it went

I built it directly on the feature branch rather than splitting it up, because the change is small
(10 files) and the audit piece needed the others first. Before building, I ran zizmor on `main`. It
found 21 problems. The plan expected two kinds: the tag pins and the token left on disk. It didn't
expect a third, `self-repository`, which flags the six `./.github/actions/setup` lines. Fixing that
went against the plan's design, so I stopped and asked you, and you chose to switch to `$/`.

One independent reviewer checked everything over three rounds:

- **Round 1** caught a real gap: the pin check skipped every line of a file with Windows line
  endings, so a tag pin in such a file passed. It also showed that one of my written-down checks
  was broken as typed (my script had silently run a corrected version). Both are fixed, and the
  written check now passes as written.
- **Round 2** approved, but noticed that one round-1 fix made the check skip symlinked files. I
  fixed that too.
- **Round 3** approved.

## Left for later

- Your GitHub settings from the plan's follow-ups: allowed-actions list (needed before CI), private
  vulnerability reporting, secret scanning and push protection, the wiki, merge methods, and the
  required review count.
- Every open PR fails CI under the SHA-pinning setting until this lands.
- Whether Dependabot can update pnpm `catalog:` entries is unknown. If its npm PRs skip or fail on
  catalog packages, that shows up after merge.
- A Dependabot security update for a package less than 7 days old will fail to install until the
  package is added to `minimumReleaseAgeExclude`. The `pnpm-workspace.yaml` comment says how.

## Things I could not prove

- That the CI jobs pass on GitHub, that GitHub accepts `$/`, zizmor's online-only audits, and
  Dependabot's own validation of its config. All of these need the pushed PR or the merge (checks
  1–5 above).

## Where the proof is

Branch `chore/public-repo-hardening`, final verified commit `1cbcba5` (the report is committed on
top). Evidence: `.verification/chore-public-repo-hardening/`.

- Acceptance criteria A1–A17 and the `$/` deviation: `ACCEPTANCE.md`
- Final run: `final/criteria.log` (A1–A12, from `criteria.sh`), `final/red-tests.log` (from
  `red-tests.sh`), `final/check.log` (code-check, exit 0, 587 tests), `final/test-slow.log` (exit 0,
  70 tests)
- Baselines: `00-baseline.log`, `00-baseline-slow.log`, `zizmor-baseline-main.log` (21 findings)
- Reviews: `REVIEW-1.md`, `REVIEW-2.md`, `REVIEW-3.md`. Run log: `LOG.md`
- Steps to rerun: `MANUAL_TEST_STEPS.md`
- A13 (CI on GitHub, Dependabot after merge): UNVERIFIED, owner's step. A15–A17 were checked by
  reading the final diff: Node built-ins only, script order, Biome override, job shapes, doc
  sentences, 10 planned files, lockfile untouched.
