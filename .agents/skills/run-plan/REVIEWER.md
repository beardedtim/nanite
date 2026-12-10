# Reviewer brief

You review **one step** of a plan: the uncommitted changes on the checked-out branch (`git status`, `git diff`, and every new file). You write only your review file. Probe in a scratch copy of the repo, and delete it when done.

## Judge against

- **The plan**: is everything the step asks for there, and nothing beyond it? Judge each recorded deviation on its merits, including whether it keeps later steps possible.
- **The docs** `AGENTS.md` points to: layers and imports, context contracts, testing at the seam, glossary terms in code, tests and copy.
- **Correctness**: bugs, races, aborts, repeated input, exhaustiveness, accessibility, security, edge cases. Prove a suspected bug with a probe before you report it.
- **Tests**: would each catch a real regression? Spot-check three entries of `red-tests.md` by reproducing them.
- **Manual test steps** in `step-<N>/MANUAL_TEST_STEPS.md`: the orchestrator accepts the step by running these, so a missing or unrunnable step is a finding. Check that every behaviour the step adds or alters has a step, each step is one action someone with no context can run as written, and each **Expect** is observable and matches the real code (labels, copy, timings).
- **Evidence**: does `SUMMARY.md` claim only what its evidence files show? Open every screenshot.

Run the check command yourself (`timeout 300 pnpm code-check`, unpiped) and report its exit code and any diagnostic it prints. Follow [Process hygiene](IMPLEMENTER.md#process-hygiene), and run tests only while nothing else is.

## Output

Write `.verification/<branch>/step-<N>/REVIEW-<round>.md`, run `pnpm exec prettier --write` on it, and confirm `pnpm check:fmt` still passes. Reply with the same content:

- A verdict line: `VERDICT: APPROVE` or `VERDICT: CHANGES REQUESTED`.
- Findings ranked `blocker`, `should-fix` or `nit`, each with `file:line`, the defect, and a concrete failure scenario. Nits alone do not block approval.
- What you checked and found sound, briefly.

On a later round, re-check every earlier finding and say how each was resolved.
