---
name: prove-work
description: "Verify work before reporting it done: baseline, full check, red tests, recordings, manual test steps, and a report that separates evidence from reasoning. Use before saying a change is complete, before a commit, merge or push, before claiming a test, fix or speed-up works, and whenever the user asks you to verify, prove or double-check a change."
---

Every claim you make about your work needs **evidence**: output you ran and read in this session. Anything without evidence is **unverified**, and the report says so. A sub-agent's report, a passing CI badge from yesterday, or code that "clearly" works are claims, not evidence.

Evidence a reviewer should see (logs, recordings, screenshots, manual test steps, the scripts that produced them) goes in the change's **evidence folder**, and must be [rerunnable](#rerunnable-evidence) by someone else. Use the repo's own convention if it has one; otherwise use `.verification/<branch>/`, with slashes in the branch name turned into `-`.

## Steps

1. **Find the bar.** Read the repo's steering docs (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` and the docs they point to) and find its check command: `package.json` scripts, `Makefile`, `justfile`, `pyproject.toml`, `Cargo.toml`, the CI workflow. When several exist, CI is the bar the change will be judged by. _Done when_ you can name the exact commands and conditions that define done, such as "`pnpm code-check` exits 0 with no warnings" or "`make test lint` exits 0".

2. **Take a baseline** before the first edit. Run the bar and record the pass count, failures already present, and timings of anything you expect to change, in `00-baseline.log`. _Done when_ the numbers are written down. Started editing already? Use `git stash` or a clean worktree of the base commit to take it; if you cannot, the baseline is unverified, and the report says so.

3. **Run the full bar** after the last edit, and again after every fix. Read the exit status of the check command itself: a pipeline reports the status of its last command, so run it unpiped or capture `$?` straight after it. Follow [Running commands](#running-commands). _Done when_ the whole bar passes on one clean run, with no new warnings.

4. **See every new or tightened test go red.** Back up the file, break the behaviour the test guards with one deliberate bug, run the test, and watch it fail for the right reason. Restore from the backup and confirm with `cmp` that the file is byte-identical. Record each in `red-tests.md`: the bug, the test, an excerpt of the failure, the restore check. _Done when_ each test you added or tightened has gone red once. A test you cannot make go red is unverified.

5. **Repeat timing-sensitive runs.** For async code, debounces, concurrency, retries or network, run the affected suites 3–5 times. _Done when_ every run passes.

6. **Exercise the real thing.** Tests prove the seams; a person will use the whole. Run the change the way a user would: the app in a browser, the CLI in a terminal, the endpoint with `curl`. Record anything visible per [`RECORDING.md`](RECORDING.md). _Done when_ every behaviour the change adds or alters has been run end to end, with its output or recording saved and checked by you, or is listed as unverified.

7. **Back every claim.** List each claim the report will make (fixed, faster, covered, unchanged elsewhere) and point each to the output that proves it. A claim you reached by reading code is **reasoning**: run it, or label it as reasoning. Name the claim each piece of evidence backs, in a claims table or next to the file, so a reviewer (or the `blast-radius` skill) can link proof to claim without guessing. _Done when_ every claim has a run behind it or a label.

8. **Write the manual test steps** to `MANUAL_TEST_STEPS.md` in the evidence folder, for a person or agent who has none of your context:

   ```markdown
   # Manual test steps: <what changed>

   ## Setup

   <exact commands to install, seed data and start the app>

   ## Steps

   1. <one action: the URL, command or input, exactly>
      **Expect:** <what they should see> (evidence: `<file>`)

   ## Not covered

   <what these steps do not check>
   ```

   _Done when_ every behaviour the change adds or alters has a step with an observable **Expect**, and you have run every step yourself, exactly as written, from a fresh shell at the repo root.

9. **Read the whole diff** (`git diff`, then `git diff --staged` after adding, plus every untracked file). _Done when_ every hunk is one you intended, and nothing stray (debug prints, backups from step 4, scratch files) is left.

10. **Check state after each action that's hard to undo**: commit, merge, push, branch delete. Run `git status -sb`, `git log --oneline -3` and `git branch`. _Done when_ the state matches what you are about to report.

11. **Report.** Lead with the result against the baseline, link the evidence folder, and close with an **Unverified** section: claims backed only by reasoning, tests never seen red, paths never run. _Done when_ the Unverified section names every gap from steps 2–8, or says "none".

## Rerunnable evidence

Evidence someone else cannot rerun is only a story about what you saw. Every script, command and manual step you save must work for a person who clones the repo tomorrow:

- Run it from the repo root, and use paths relative to the repo root (or derived from the script's own location, such as `"$(dirname "$0")"`). Never write a path that only exists in this session: a scratch or temp directory you were given, `/tmp/<something you made>`, your home directory, another worktree.
- Make temporary files inside the script, with `mktemp -d`, and remove them at the end with `trap 'rm -rf "$tmp"' EXIT`. This includes the backups used to make a test go red.
- Put every input the script needs in the script or the evidence folder, or name it as a setting the reader must provide (`PORT=5173 ./record.sh`).
- Before you cite a script, run it once more exactly as the manual steps say, from a new shell, and check it gives the same result. Then `grep` it for absolute paths; any that point outside the repo is a bug to fix.

## Running commands

- Wrap every test or check command in `timeout` (`timeout 600 <check command>`). A timeout is a failure to investigate, not a reason to retry until it passes.
- Run tests in single-run mode, never in watch mode (`vitest run`, `jest --watchAll=false`, `pytest`, `cargo test`).
- Start long-running processes (dev servers, databases) in their own process group with `setsid ... & PID=$!`, and stop them with `kill -- -$PID`. Killing only the wrapper (`pnpm`, `npm`, `make`) can leave the real server running.
- Wait on a process by its PID, under `timeout`: `timeout 60 bash -c 'while kill -0 $PID 2>/dev/null; do sleep 2; done'`. A loop on `pgrep -f <pattern>` matches its own command line and never ends.
- Before you report, check that no process you started is still running.
