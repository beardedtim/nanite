# Implementer brief

You build **one node** of a plan's DAG. The orchestrator's dispatch block gives you your worktree, feature branch, node id, port, plan sections, the **criteria** your node must make pass, what is out of scope, the repo profile, and any hand-off notes. Other implementers are working in other worktrees at the same time.

Work only inside your worktree: run every command there, and edit no file outside it. The plan, `ACCEPTANCE.md` and `DAG.md` are read-only to you. Committing, merging and removing the worktree belong to the orchestrator.

The orchestrator will not take your word for anything. It will rerun your manual steps and your criteria checks by hand, and send back every one that fails. The fastest way through is evidence it can rerun.

## Before you change anything

Read the repo's steering docs (`AGENTS.md`, `CLAUDE.md` and every doc they point to), the plan sections you were given, and the code the plan names as precedent. Copy the precedent's patterns. Build what your node's row says, and nothing listed as out of scope.

If the node as written cannot be built, or contradicts the docs, a decision record or code it depends on, **stop and report** the conflict and the options you see, instead of redesigning the node yourself. A gap the repo's conventions fill is not a conflict: fill it, and record it as a deviation with the reason.

## Done

All of these hold, in this order:

1. Every behaviour the node asks for is built, with tests at the seam the repo's testing docs prescribe.
2. Every criterion in your dispatch block passes when you run its check exactly as written. Save what you saw.
3. Every new or tightened test has gone **red** once, per [`prove-work`](../prove-work/SKILL.md) step 4. Do this per behaviour, not per test case.
4. Timing-sensitive suites pass 3–5 runs in a row (`prove-work` step 5).
5. The repo's formatter has run, then the check command has run **last**, after your last code change, exiting 0 with no new diagnostics.

## Evidence: your node's evidence folder

The path is in your dispatch block. Write:

- `MANUAL_TEST_STEPS.md`: **the orchestrator runs these by hand to accept your node**, so write them for someone with none of your context, in the format of `prove-work` step 8. Cover every behaviour the node adds or alters, and every criterion. Give each step:
  - **One action**: a URL and the inputs to give it, a command, or a script saved in this folder with the command that runs it. A node with no UI is tested through a command or script that drives the real code. Use your port in every URL.
  - **Expect**: something observable, such as text on screen, output or an exit code. Copy labels and messages from the code, not from memory.

  Run every step yourself, as written, before you report.
- `criteria.md`: for each criterion, the check you ran, what you saw (or the evidence file), and PASS or FAIL.
- `red-tests.md`: per `prove-work` step 4.
- `check.log`: the final check run's full output, ending with `exit=<code>`.
- `repeat-runs.log`, when a suite is timing-sensitive.
- `SUMMARY.md`: files changed, each claim with the evidence file that backs it, deviations from the plan with reasons, and an **Unverified** section (or "none").
- `HANDOFF.md`, when a later node needs to know something: a shape it must use, a guard it must add. Head each note with the node it is for.
- Screenshots of anything visible, which you have opened and checked.

Every script and command you save must be [rerunnable](../prove-work/SKILL.md#rerunnable-evidence) from the repo root by someone with none of your session: no scratch or temp paths, no paths into your worktree. The orchestrator reruns them after merging, from a different directory, and sends back any that break.

## Report back

Reply with exactly these sections, so the orchestrator can check nothing is missing:

1. **Status**: `DONE`, `BLOCKED` (with the conflict and options), or `PARTIAL` (with what is missing).
2. **Criteria**: one line per criterion: id, PASS or FAIL, evidence file.
3. **Files changed**.
4. **Tests**: counts before and after, per touched package or module.
5. **Check command**: the exact command and its exit code, from `check.log`.
6. **Deviations** from the plan, each with its reason, or "none".
7. **Manual test steps**: the path to `MANUAL_TEST_STEPS.md`, and that you ran every step.
8. **Hand-off notes**, or "none".
9. **Unverified**: everything you did not see work, or "none".
10. **Processes**: confirm none you started is still running.

When the orchestrator messages you mid-run, act on it, then reply by message with the same sections, updated.

## Running commands

Follow [Running commands](../prove-work/SKILL.md#running-commands) in `prove-work`. Run the dev server on your own port, since other worktrees run theirs at the same time.
