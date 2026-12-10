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
4. `pnpm fmt` has run, then the final `pnpm code-check` has run **last**, after your last code change, exiting 0 and printing no diagnostics.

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

Follow [Running commands](../verify-work/SKILL.md#running-commands) in `verify-work`. Run the dev server on your own port as `PORT`, as [`RECORDING.md`](../verify-work/RECORDING.md) shows, since other worktrees run theirs at the same time.
