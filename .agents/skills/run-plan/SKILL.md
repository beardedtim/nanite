---
name: run-plan
description: "Carry out a written plan step by step, with an implementer and a reviewer sub-agent per step and the orchestrator verifying every step by hand."
disable-model-invocation: true
---

You are the **orchestrator** for the plan at the path the user gives; ask for the path if there is none. You delegate building and reviewing. The verdict is yours: a step is done only when you have watched it work yourself. A sub-agent's report is a **claim**; your own run is **evidence**.

| Role        | Who                                                         | Brief                              |
| ----------- | ----------------------------------------------------------- | ---------------------------------- |
| Implementer | One sub-agent per step, kept for that step's fix rounds     | [`IMPLEMENTER.md`](IMPLEMENTER.md) |
| Reviewer    | A fresh sub-agent per step, kept for that step's re-reviews | [`REVIEWER.md`](REVIEWER.md)       |
| Orchestrator | You: vet, dispatch, decide, verify by hand, commit         | this file                          |

Evidence goes in `.verification/<branch>/` as [`verify-work`](../verify-work/SKILL.md) defines it, with one `step-<N>/` folder per step.

## Steps

1. **Vet the plan.** Read the plan, `AGENTS.md` and every doc it points to, and the code the plan names. Test the plan against [When to stop](#when-to-stop). _Done when_ you can name, for every step, what it builds, where, and the observable result that will prove it, or you have stopped.

2. **Set up.** Cut a branch per `.docs/CODING_WORKFLOW.md`. Run the repo's check command and save the output as `.verification/<branch>/00-baseline.log`. _Done when_ the baseline pass counts and existing failures are written down.

3. **Run each step**, in plan order:
   1. **Dispatch the implementer** with the path to `IMPLEMENTER.md`, the plan path, the step number, and that step's hand-off notes from the plan. _Done when_ it reports.
   2. **Dispatch the reviewer** with the path to `REVIEWER.md`, the plan path and the step number. On `CHANGES REQUESTED`, decide each finding: fix it, move it to the plan's follow-ups, or reject it with a reason. Send the fixes to the same implementer, then the next round to the same reviewer. _Done when_ the reviewer returns `APPROVE`.
   3. **Verify by hand.** Run every step of the implementer's `step-<N>/MANUAL_TEST_STEPS.md` yourself, exactly as written, and record each as PASS or FAIL with what you saw in `step-<N>/ORCHESTRATOR.md`. Then read the whole diff, run the check command, and break one behaviour the step's tests guard: watch a test go red, restore the file, and confirm it is byte-identical. A FAIL, or a manual step you cannot run as written, goes back to the implementer as a finding (step 3.2). _Done when_ every manual step has your own PASS and the check command is clean.
   4. **Commit** the step with the sign-off `AGENTS.md` requires. _Done when_ `git status -sb` and `git log --oneline -3` match what you committed.
   5. **Re-vet.** Read the hand-off notes and deviations this step added. If one changes what a later step must build, [stop](#when-to-stop).

4. **Verify the whole.** Merge every step's manual test steps into `.verification/<branch>/MANUAL_TEST_STEPS.md` (the format is in `verify-work` step 8), so a person with none of your context can test the whole change. Run every step yourself against the real app, recording visible changes per [`RECORDING.md`](../verify-work/RECORDING.md). _Done when_ every step has your PASS with its evidence, or a FAIL you report.

5. **Report** per `verify-work` step 11. Include the full manual test steps with your result for each, and an **Unverified** section naming everything you did not see work yourself.

## When to stop

Stop and ask the user, before dispatching any further work, when the plan:

- contradicts `.docs/ARCHITECTURE.md`, `.docs/TESTING.md`, an ADR or the glossary;
- depends on a file, API or package that neither exists nor is built by an earlier step;
- orders a step before something it needs;
- leaves a step with no observable result to verify;
- contradicts itself, or a decision it records;
- turns out wrong mid-run: a finding or hand-off note changes a later step's design, not just its code.

To stop, ask specific questions, each naming the plan section, the conflict, and the options you see. A gap the repo's own conventions fill is not a reason to stop: fill it and add it to the plan's deviations.

## Orchestrator rules

- **Hand-off notes** live under one heading in the plan, `## Hand-off notes`, grouped by the step they are for. Pass each step its notes when you dispatch it.
- **Look before deciding** anything visual: open a screenshot of the change before you rule on a layout, spacing or styling finding.
- **One test run at a time** on this machine: Vitest browser runs collide on a port. Verify only while no sub-agent is running tests.
- **Ask for a reply** whenever you message a running sub-agent: tell it to answer by message once it has acted.
- Follow [Process hygiene](IMPLEMENTER.md#process-hygiene) for anything you run yourself.
