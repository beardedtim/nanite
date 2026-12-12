VERDICT: APPROVE

Review round 1 of `sandbox-user-script` (whole plan), `git diff main...sandbox-user-script` at 05845a9.

## Criteria (each run by the reviewer)

- A1 PASS: `ok`.
- A2 PASS: no output, exit 1.
- A3 PASS: exactly the four files under `scripts/sandbox/`, none under `.agents/sandbox`, `run.sh` executable, `git log --follow` reaches 59ce316 and 1ee1219. b086cdd is a pure rename (4 files, 0 +/-).
- A4 PASS: `git grep` gives no output, exit 1.
- A5 PASS: `ok`.
- A6 PASS: the header shows only the two forms, no `--attach`, exit 2.
- A7 PASS: the usage's first line, exit 2 (run under bash for `PIPESTATUS`).
- A8 PASS: interactive message, exit 2, `sbx ls` unchanged (output compared in scratch, not saved).
- A9 PASS: `0`; lines 9 and 25 present.
- A10 PASS: `15:scripts/`; ` 0a`.
- A11 PASS: line 32, above `# This file` at line 34.
- A12 UNVERIFIED (as expected): reviewed by reading. The launch path is the old `--attach` path unchanged: guard, plan resolve, fetch, versions, `sbx env create`, checkout, plan copy, `pnpm install`, `sbx run --name "$name" -w "$repo" -- "$prompt"`, then the detach lines (with `$0`) or `finish_run`. `finish_run`'s checks log path (`$repo/.scratch/sandbox-runs/$name.checks.log`) is the same as the old `log_path`-derived one. `finish_run` creates the folder itself, so dropping the launch-time `mkdir` is safe.
- A13 PASS: `pnpm fmt` exit 0, `git status --porcelain` unchanged (empty). `pnpm code-check` exit 0, 587 tests (6+34+245+144+41+71+46), no warnings.
- A14 PASS: missing plan with no terminal gives the interactive message and exit 2. Under a pty with stdout piped: message, exit 2. Under a pty with stdin `</dev/null`: message, exit 2. Under a full pty with a missing plan: `plan not found`, exit 1, so the guard lets a terminal through. `--finish x y` gives usage, exit 2.
- A15 PASS: the grep finds nothing. The diff keeps the detach lines byte-for-byte with `$0`, keeps `SANDBOX_PROMPT`, and moves the Ctrl-\ text into the `<plan-path>` description.
- A16 PASS: `sbxenv.yaml` line 1, `AGENTS.md` `## Workflow` (only the workflow line, blank lines correct), the `.prettierignore` block and the CODEOWNERS comment all match the plan's wording.
- A17 PASS: the `--stat` shows only planned files plus evidence. The full `git diff -M` shows both `nanite-dev/` files as 100% similarity renames. See the nit on this check's wording.

## Findings

- nit: `.github/CODEOWNERS:32`. `@beardedtim` starts at column 28; every other entry uses column 29. This copies the plan's text exactly, so it is cosmetic only. One more space would align it.
- nit: ACCEPTANCE.md A17. `git diff -M main...HEAD -- scripts/sandbox/nanite-dev` shows the two files as new files, not renames, because the pathspec leaves out the rename source. Content is unchanged: the full `git diff -M main...HEAD` shows `similarity index 100%`. Only the check's wording is wrong.
- nit: SUMMARY.md's claims table has no row for A16 or A17, though both pass.

## Checked and sound

- Red tests: reran `red-tests.sh`. Removing the guard gives `plan not found` and exit 1, and the restore is byte-identical. Two red probes of my own, both restored and confirmed with `cmp` (run.sh also matches `HEAD`):
  - Dropping only `-t 1` makes the A14 stdout-pipe check go red (`plan not found`, exit 1).
  - Moving the guard below plan resolution makes A14's missing-plan check go red.
- Manual steps 1–5 run as written. Step 1's output is identical to `criteria.log` (`diff` clean). Steps 2, 3 (via `script`) and 4 match their Expect lines, and the sandbox list was unchanged. Step 5 matches `red-tests.log`.
- Evidence: no absolute paths outside the repo in `.verification/sandbox-user-script/`. `check.log`'s 587-test total matches my run.
- Commits: all three are signed off `By: Agent 47 (session-01djugxd)` only. The move is its own commit.
- No `sandbox` mention is left in tracked files outside `scripts/sandbox/`, except the two new comments.
- Deviations: building on the host was the user's call. Skipping `test:slow` follows `.docs/CODING_WORKFLOW.md`, since no service or adapter changed.
