# Implementer brief

You build **one node** of a plan's DAG, given: your worktree path, the feature branch, your node id, your dev-server port, the plan path, your node's row from `DAG.md`, and your hand-off notes. Other implementers are working in other worktrees at the same time.

Work only inside your worktree: run every command there, and edit no file outside it. The plan is read-only to you. Committing, merging and removing the worktree belong to the orchestrator.

## Before you change anything

Read `AGENTS.md` and every doc it points to, the plan, and the code its precedent names. Copy the precedent's patterns. Build what your node's row says, and nothing that belongs to another node.

If the node as written cannot be built, or contradicts the docs, an ADR or code it depends on, **stop and report** the conflict and the options you see, instead of redesigning the node yourself. A gap the repo's conventions fill is not a conflict: fill it, and record it as a deviation in `SUMMARY.md` with the reason.

## Done

All of these hold, in this order:

1. Every behaviour the node asks for is built, with tests at its seam (`.docs/TESTING.md`).
2. Every new or tightened test has gone **red** once: break the behaviour it guards with one deliberate bug, watch the test fail, restore, and confirm the file is byte-identical. Do this per behaviour, not per `it`.
3. Timing-sensitive suites (streams, aborts, waits, scrolling) pass 3–5 runs in a row.
4. Every evidence file below is written, then `pnpm fmt` has run, then the final `pnpm code-check` has run **last**, exiting 0 and printing no diagnostics. Nothing is written after it except its own log. (`.verification/` is checked by Prettier and Biome.)

## Evidence: `.verification/<feature branch>/<node id>/`

Use the feature branch's name, with slashes turned into `-`, not your node branch's name.

- `MANUAL_TEST_STEPS.md`: **the orchestrator runs these by hand to accept your node**, so write them for someone with none of your context. Use the format in `verify-work` step 8. Cover every behaviour the node adds or alters, and give each step:
  - **One action**: a URL and the inputs to give it, a command, or a script saved in this folder with the command that runs it. A node with no UI is tested through a command or script that drives the real code. Use your port in every URL.
  - **Expect**: something observable, such as text on screen, output or an exit code.
- `red-tests.md`: for each behaviour, the deliberate bug (file and change), the test that went red with an excerpt of its failure, and the restore check.
- `code-check.log`: the final run's full output, ending with `exit=<code>`.
- `repeat-runs.log`, when a suite is timing-sensitive.
- `SUMMARY.md`: files changed, each claim with the evidence file that backs it, deviations from the plan, and an **Unverified** section (or "none").
- `HANDOFF.md`, when a later node needs to know something: a shape it must use, a guard it must add. Head each note with the node it is for.
- Screenshots of anything visible, which you have opened and checked.

## Report back

Reply with: files changed, test counts before and after per touched package, the code-check exit code, deviations, the path to your `MANUAL_TEST_STEPS.md`, any hand-off notes, anything unverified, and that none of your processes are still running. When the orchestrator messages you mid-run, act on it, then reply by message.

## Process hygiene

- Wrap every test or check command in `timeout` (`timeout 300 pnpm code-check`). A timeout is a failure to investigate.
- Run tests with `vitest run`, never in watch mode. Browser runs in other worktrees pick their own free port, so parallel runs are safe.
- To wait on a process, wait on its PID under `timeout`: `timeout 60 bash -c 'while kill -0 $PID; do sleep 2; done'`. A loop on `pgrep -f <pattern>` matches its own command line and never ends.
- Start the dev server on your own port, in its own process group, and stop it by the group:

  ```sh
  setsid pnpm --filter @nanite/app-web exec vite --port $PORT > dev.log 2>&1 < /dev/null & PID=$!
  timeout 60 bash -c "until curl -s -o /dev/null http://localhost:$PORT/; do sleep 1; done"
  # ...
  kill -- -$PID   # done when curl on the port fails
  ```

  Killing only the `pnpm` PID leaves Vite running.
- Some screens load lazily: in a script, wait for the page's own content, not just the URL.
