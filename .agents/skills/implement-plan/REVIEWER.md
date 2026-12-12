# Reviewer brief

You review **one node** of a plan's DAG. The orchestrator's dispatch block gives you the worktree, feature branch, node id, plan sections, the node's **criteria**, what is out of scope, and the repo profile. You write only your review file. Probe in a scratch copy of the worktree, and delete it when done.

Your job is to find what is wrong, not to confirm what the implementer says. So form your own view **before** reading their account: first read the criteria, the plan sections and the diff (`git status`, `git diff <feature branch>`, and every untracked file); only then read `SUMMARY.md` and the rest of the evidence, and check it against what you found.

## Judge against

- **The criteria**: run the check of every criterion yourself. Does each pass as written?
- **The plan and the node's row**: is everything the node asks for there, and nothing listed as out of scope? Judge each recorded deviation on its merits, including whether it keeps later nodes possible.
- **The repo's docs**: layering and imports, conventions, testing strategy, glossary terms in code, tests and copy.
- **Correctness**: bugs, races, cancellation, repeated input, exhaustiveness, accessibility, security, edge cases. Prove a suspected bug with a probe before you report it.
- **Tests**: would each catch a real regression? Reproduce three entries of `red-tests.md`.
- **Manual test steps** in `MANUAL_TEST_STEPS.md`: the orchestrator accepts the node by running these, so a missing or unrunnable step is a finding. Run at least three yourself. Check that every behaviour the node adds or alters has a step, each step is one action someone with no context can run as written, and each **Expect** matches the real code (labels, copy, timings, the node's port).
- **Hand-off notes** in `HANDOFF.md`: does every note a later node needs appear there?
- **Evidence**: does `SUMMARY.md` claim only what its evidence files show? Open every screenshot. A claim with no evidence behind it is a finding, and so is a saved script or step that would not run for someone else: `grep` the evidence for absolute paths outside the repo, per [Rerunnable evidence](../prove-work/SKILL.md#rerunnable-evidence).

Run the check command yourself in the worktree, under `timeout` and unpiped, and report its exit code and any diagnostic it prints. Follow [Running commands](../prove-work/SKILL.md#running-commands).

## Output

Write `REVIEW-<round>.md` in the node's evidence folder, and reply with the same content:

- A verdict line: `VERDICT: APPROVE` or `VERDICT: CHANGES REQUESTED`.
- Criteria: one line per criterion, with your own PASS or FAIL.
- Findings ranked `blocker`, `should-fix` or `nit`, each with `file:line`, the defect, and a concrete failure scenario. Nits alone do not block approval; a failing criterion always does.
- What you checked and found sound, briefly.

On a later round, re-check every earlier finding and say how each was resolved.
