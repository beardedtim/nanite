---
name: verify-work
description: "Verify work before reporting it done. Use before saying a change is complete, before a commit, merge or push, and before claiming a test, fix or speed-up works."
---

Every claim you make about your work needs **evidence**: output you ran and read in this session. Anything without evidence is **unverified**, and the report says so. Evidence a reviewer should see (recordings, screenshots, manual test steps) goes in the change's **evidence folder**, `.verification/<branch>/`, with slashes in the branch name turned into `-`.

## Steps

1. **Find the bar.** Read the repo's steering docs (`AGENTS.md`, the docs it points to) and its check command (`package.json` scripts, CI workflow). _Done when_ you can name the exact commands and conditions that define done, such as "`pnpm code-check` exits 0 with no warnings".


2. **Take a baseline** before the first edit. Run the bar and record the pass count, failures already present, and timings of anything you expect to change. _Done when_ the numbers are written down. Started editing already? The baseline is unverified; say so in the report.


3. **Run the full bar** after the last edit, and again after every fix. Read the exit status of the check command itself: a pipeline reports the status of its last command, so run it unpiped or capture `$?` straight after it. Follow [Running commands](#running-commands). _Done when_ the whole bar passes on one clean run, with no warnings.


4. **See every new or tightened test go red.** Back up the file, break the behaviour the test guards with one deliberate bug, run the test, and watch it fail. Restore from the backup and confirm with `cmp` against the backup that the file is byte-identical (`git diff` shows nothing for a file git does not track yet). _Done when_ each test you added or tightened has gone red once. A test you cannot make go red is unverified.


5. **Repeat timing-sensitive runs.** For async code, debounces, concurrency or network, run the affected suites 3–5 times. _Done when_ every run passes.


6. **Record visible changes** in the real app, following [`RECORDING.md`](RECORDING.md): a Playwright video and screenshots for anything on screen, an asciinema cast for anything seen only in a terminal. _Done when_ every visible change has a recording in the evidence folder that you have checked, or is listed as unverified.


7. **Back every claim.** List each claim the report will make (fixed, faster, covered, unchanged in production) and point each to the output that proves it. A claim you reached by reading code is reasoning: run it, or label it as reasoning. _Done when_ every claim has a run behind it or a label.


8. **Write the manual test steps** to `.verification/<branch>/MANUAL_TEST_STEPS.md`, for a person or agent who has none of your context:

   ```markdown
   # Manual test steps: <what changed>

   ## Setup

   <exact commands to install, seed data and start the app>

   ## Steps

   1. <one action: the URL, command or input, exactly>
      **Expect:** <what they should see> (recording: `<file>`)

   ## Not covered

   <what these steps do not check>
   ```

   _Done when_ every behaviour the change adds or alters has a step with an observable **Expect**, and each recorded change names its recording.


9. **Read the whole diff** (`git diff`, then `git diff --staged` after adding). _Done when_ every hunk is one you intended.


10. **Check state after each action that's hard to undo**: commit, merge, push, branch delete. Run `git status -sb`, `git log --oneline -3` and `git branch`. _Done when_ the state matches what you are about to report.


11. **Report.** State the results against the baseline and link the evidence folder, then close with an **Unverified** section: claims backed only by reasoning, tests never seen red, paths never run. _Done when_ the Unverified section names every gap from steps 2–7, or says "none".

## Running commands

- Wrap every test or check command in `timeout` (`timeout 300 pnpm code-check`). A timeout is a failure to investigate.
- Run tests with `vitest run`, never in watch mode. Parallel runs are safe: each Vitest browser run takes a free port.
- Wait on a process by its PID, under `timeout`: `timeout 60 bash -c 'while kill -0 $PID; do sleep 2; done'`. A loop on `pgrep -f <pattern>` matches its own command line and never ends.
- Start and stop the dev server as [`RECORDING.md`](RECORDING.md) step 1 and step 5 say.
- Before you report, check that no process you started is still running.
