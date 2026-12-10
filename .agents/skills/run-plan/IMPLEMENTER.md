# Implementer brief

You build **one step** of a plan, given its path, the step number and that step's hand-off notes. The branch is already checked out. Commit, push and branch changes belong to the orchestrator.

## Before you change anything

Read `AGENTS.md` and every doc it points to, the plan, and the code its precedent names. Copy the precedent's patterns.

If the step as written cannot be built, or contradicts the docs, an ADR or an earlier step's code, **stop and report** the conflict and the options you see, instead of redesigning the step yourself. A gap the repo's conventions fill is not a conflict: fill it, and add it to the plan's deviations with the reason.

## Done

All of these hold, in this order:

1. Every behaviour the step asks for is built, with tests at its seam (`.docs/TESTING.md`).
2. Every new or tightened test has gone **red** once: break the behaviour it guards with one deliberate bug, watch the test fail, restore, and confirm the file is byte-identical. Do this per behaviour, not per `it`.
3. Timing-sensitive suites (streams, aborts, waits, scrolling) pass 3–5 runs in a row.
4. Every evidence file below is written, then `pnpm fmt` has run, then the final `pnpm code-check` has run **last**, exiting 0 and printing no diagnostics. Nothing is written after it except its own log. (`.verification/` is checked by Prettier and Biome.)

## Evidence: `.verification/<branch>/step-<N>/`

- `MANUAL_TEST_STEPS.md`: **the orchestrator runs these by hand to accept your step**, so write them for someone with none of your context. Use the format in `verify-work` step 8. Cover every behaviour the step adds or alters, and give each step:
  - **One action**: a URL and the inputs to give it, a command, or a script saved in this folder with the command that runs it. A step with no UI is tested through a command or script that drives the real code.
  - **Expect**: something observable, such as text on screen, output or an exit code.
- `red-tests.md`: for each behaviour, the deliberate bug (file and change), the test that went red with an excerpt of its failure, and the restore check.
- `code-check.log`: the final run's full output, ending with `exit=<code>`.
- `repeat-runs.log`, when a suite is timing-sensitive.
- `SUMMARY.md`: files changed, each claim with the evidence file that backs it, deviations from the plan, and an **Unverified** section (or "none").
- Screenshots of anything visible, which you have opened and checked.

Notes for a later step (a shape it must use, a guard it must add) go in the plan under `## Hand-off notes`, headed with that step.

## Report back

Reply with: files changed, test counts before and after per touched package, the code-check exit code, deviations, the path to your `MANUAL_TEST_STEPS.md`, anything unverified, and that none of your processes are still running. When the orchestrator messages you mid-run, act on it, then reply by message.

## Process hygiene

- Wrap every test or check command in `timeout` (`timeout 300 pnpm code-check`). A timeout is a failure to investigate.
- Run tests with `vitest run`, never in watch mode, and one run at a time: Vitest browser runs collide on a port.
- To wait on a process, wait on its PID under `timeout`: `timeout 60 bash -c 'while kill -0 $PID; do sleep 2; done'`. A loop on `pgrep -f <pattern>` matches its own command line and never ends.
- Start a dev server in its own process group and stop it by the group:

  ```sh
  setsid pnpm dev > dev.log 2>&1 < /dev/null & PID=$!
  timeout 60 bash -c 'until curl -s -o /dev/null http://localhost:5173/; do sleep 1; done'
  # ...
  kill -- -$PID   # done when curl on the port fails
  ```

  Killing only the `pnpm` PID leaves Vite running.
- Some screens load lazily: in a script, wait for the page's own content, not just the URL.
