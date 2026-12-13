# Manual test steps: the plan sandbox is a script the user runs

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/sandbox-user-script/evidence.tar.xz -C .verification/sandbox-user-script`.

## Setup

From the repo root, on the `sandbox-user-script` branch. Needs bash, git and `script`
(util-linux). Step 4 and step 7 also need `sbx`.

## Steps

1. `bash .verification/sandbox-user-script/criteria.sh`
   **Expect:** each section shows what its heading says: `ok` for the skill, no AGENTS.md
   match (`exit=1`), the four files under `scripts/sandbox/` and nothing under
   `.agents/sandbox`, history reaching `1ee1219`, no stale references (`git-grep-exit=1`),
   the usage with only `scripts/sandbox/run.sh [--base <ref>] <plan-path>` and
   `scripts/sandbox/run.sh --finish <sandbox>` and `exit=2`, `--attach` giving the usage's
   first line and `exit=2`, and `run.sh is interactive: run it from your own terminal`,
   `exit=2`, `unchanged`. (evidence: `criteria.log`)
2. `scripts/sandbox/run.sh AGENTS.md </dev/null; echo "exit=$?"`
   **Expect:** `run.sh is interactive: run it from your own terminal`, then `exit=2`.
3. `scripts/sandbox/run.sh AGENTS.md | cat`, typed in a real terminal.
   **Expect:** the same message: stdout is a pipe, so it refuses too.
4. `sbx ls; scripts/sandbox/run.sh --attach AGENTS.md; echo "exit=$?"; sbx ls`
   **Expect:** the usage text, `exit=2`, and the same sandbox list before and after.
5. `bash .verification/sandbox-user-script/red-tests.sh`
   **Expect:** intact → the interactive message and `exit=2`; guard removed → `plan not
   found: does-not-exist.md` and `exit=1`; `restored: byte-identical`; then the message and
   `exit=2` again. (evidence: `red-tests.log`)
6. `pnpm fmt && git status --short && pnpm code-check; echo "exit=$?"`
   **Expect:** no files listed by `git status`, `exit=0`, 587 tests passing, no warnings.
   (evidence: `check.log`)
7. **The owner only, from their own terminal, with `sbx`:**
   `scripts/sandbox/run.sh <a plan under .scratch/>`
   **Expect:** `sandbox nanite-plan-…: implement-plan on origin/main (…)`, then a Claude
   session in the sandbox already running `/implement-plan <the plan>`. When you quit the
   session, `PASS`/`FAIL` lines for `pnpm code-check` and `pnpm test:slow`, then
   `Branches from nanite-plan-…:`. If you detach with Ctrl-\ instead, it prints
   `Detached; …`, the re-attach command and `<the path you typed> --finish <name>`.

## Not covered

- Step 7 was not run by the agent: the guard refuses it without a person at a terminal, by
  design. It is the only check that the sandbox still sees the repo as its workspace from the
  new folder (`workspace.path: ../..` is relative to `sbxenv.yaml`, at the same depth as
  before).
- `--finish` on a real finished sandbox was not run (no sandbox to finish). Its code changed
  only in how it names the checks log, which is the same path as before.
