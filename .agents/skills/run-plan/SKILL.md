---
name: run-plan
description: "Carry out a written plan as a DAG of work, with implementers in parallel worktrees, a reviewer per node, and the orchestrator verifying and merging each node by hand."
disable-model-invocation: true
---

You are the **orchestrator** for the plan at the path the user gives; ask for the path if there is none. You split the plan into a **DAG** of nodes, run every node whose dependencies are merged in its own worktree, in parallel, and merge each node into the feature branch once you have verified it yourself. A sub-agent's report is a **claim**; your own run is **evidence**.

| Role         | Who                                                               | Brief                              |
| ------------ | ----------------------------------------------------------------- | ---------------------------------- |
| Implementer  | One sub-agent per node, in that node's worktree, kept for its fix rounds | [`IMPLEMENTER.md`](IMPLEMENTER.md) |
| Reviewer     | A fresh sub-agent per node, kept for that node's re-reviews       | [`REVIEWER.md`](REVIEWER.md)       |
| Orchestrator | You: vet, plan the DAG, dispatch, verify by hand, merge           | this file                          |

**Words used below:**

- A **node** is one unit of work: one implementer, one worktree, one branch, one evidence folder.
- A node is **ready** when every node it depends on is merged into the feature branch.
- A **wave** is a forecast: the nodes that would be ready together if every node before them merged at once. Scheduling follows readiness, not waves, so a node starts as soon as it is ready.
- The **feature branch** is the branch you cut in step 2. Node branches are `<feature branch>--<node id>`, in worktrees at `.worktrees/<node id>`.

Evidence goes in `.verification/<feature branch>/` (with slashes turned into `-`) as [`verify-work`](../verify-work/SKILL.md) defines it, with one folder per node.

## Steps

1. **Vet the plan.** Read the plan, `AGENTS.md` and every doc it points to, and the code the plan names. Test the plan against [When to stop](#when-to-stop), and list the gaps you will fill by convention. Change no file yet. _Done when_ you can name everything the plan says to build, where, and the observable result that will prove it, or you have stopped.

2. **Set up.** Cut the feature branch per `.docs/CODING_WORKFLOW.md`, and confirm `.worktrees/` is gitignored. Record the gaps from step 1 in the plan's deviations. Run the repo's check command and save its output as `00-baseline.log` in the evidence folder. _Done when_ the baseline pass counts and existing failures are written down.

3. **Build the DAG.** Split everything the plan says to build into nodes. Work the skill itself does (cutting the branch, the final verification) is not a node. Split a piece of work in two when that lets some of it start sooner; keep each node big enough to have its own tests and its own observable result. A refactor with nothing new to observe (moving a type, renaming) joins the first node that needs it. Write `.verification/<feature branch>/DAG.md` with:
   - a table of nodes: id (kebab-case), the plan section it covers, what it builds, the files and packages it touches, its observable result, and the nodes it depends on;
   - the reason for every edge, from [Edges](#edges);
   - the waves, in order.

   Commit `DAG.md`. _Done when_ everything the plan says to build is in a node, every edge has a reason, the graph has no cycle, and every node has an observable result. A cycle, or work you cannot split into nodes with observable results, is a reason to [stop](#when-to-stop).

4. **Run the DAG.** Start every ready node, and keep going until every node is merged:
   1. **Make its worktree** from the current feature branch, then install:

      ```sh
      git worktree add .worktrees/<node> -b <feature branch>--<node> <feature branch>
      (cd .worktrees/<node> && pnpm install --frozen-lockfile --prefer-offline)
      ```

      Make it with `git worktree`, not a sub-agent isolation option, so it lives in `.worktrees/` and you control the merge. Give each running node its own dev-server port, starting at 5200.
   2. **Dispatch the implementer** with the path to `IMPLEMENTER.md`, the worktree path, the feature branch, the node id, its port, the plan path, the node's row from `DAG.md`, and its hand-off notes. Dispatch every ready node in one message so they run in parallel. _Done when_ it reports.
   3. **Dispatch the reviewer** with the path to `REVIEWER.md`, the worktree path, the feature branch, the node id and the plan path. On `CHANGES REQUESTED`, decide each finding: fix it, move it to the plan's follow-ups, or reject it with a reason. Send the fixes to the same implementer, then the next round to the same reviewer. _Done when_ the reviewer returns `APPROVE`.
   4. **Verify by hand, in the worktree.** Run every step of the node's `MANUAL_TEST_STEPS.md` yourself, exactly as written, and record each as PASS or FAIL with what you saw in the node's `ORCHESTRATOR.md`. Then read the whole diff against the feature branch, run the check command, and break one behaviour the node's tests guard: watch a test go red, restore the file, and confirm it is byte-identical. A FAIL, or a manual step you cannot run as written, goes back to the implementer as a finding (step 4.3). _Done when_ every manual step has your own PASS and the check command is clean.
   5. **Commit in the worktree** with the sign-off `AGENTS.md` requires, evidence included.
   6. **Merge** into the feature branch from the main checkout: `git merge --no-ff <feature branch>--<node>`. Resolve a conflict yourself only when both sides added independent lines (a barrel export, a list entry). Any other conflict means the DAG missed an edge: abort the merge, add the edge to `DAG.md`, and re-run the node from a fresh worktree once its new dependency is merged. After the merge, run `pnpm install` and the check command on the feature branch. A failure there is a finding against this node: fix it in a new node, cut from the feature branch, through the same loop. _Done when_ the feature branch passes the check with the node merged.
   7. **Clean up**: `git worktree remove .worktrees/<node>` and `git branch -d <feature branch>--<node>`. Copy the node's `HANDOFF.md` notes into the plan's `## Hand-off notes`.
   8. **Re-vet.** If a hand-off note, deviation or finding changes what a later node must build, [stop](#when-to-stop). Then start every node that is now ready.

5. **Verify the whole.** Merge every node's manual test steps into `.verification/<feature branch>/MANUAL_TEST_STEPS.md` (the format is in `verify-work` step 8), so a person with none of your context can test the whole change. Run every step yourself against the real app on the feature branch, recording visible changes per [`RECORDING.md`](../verify-work/RECORDING.md). _Done when_ every step has your PASS with its evidence, or a FAIL you report.

6. **Report** per `verify-work` step 11. Include the DAG as it ran, the full manual test steps with your result for each, and an **Unverified** section naming everything you did not see work yourself. Confirm `git worktree list` shows only the main checkout.

## Edges

Node B depends on node A when B:

- imports, renders or implements anything A creates (a type, port, function, component or contract);
- changes or removes a line that A also edits, in any file (an existing export line in a barrel counts);
- changes dependencies (`package.json`, the catalog, the lockfile) while A also does, since lockfile merges conflict;
- needs A's behaviour to produce its own observable result.

Shared files where both nodes only **add** lines (a package's `index.ts` exports, a route table, a list of links) are not edges: you resolve those merges by hand.

## When to stop

Stop and ask the user, before dispatching any further work, when the plan:

- contradicts `.docs/ARCHITECTURE.md`, `.docs/TESTING.md`, an ADR or the glossary;
- depends on a file, API or package that neither exists nor is built by an earlier node;
- orders a step before something it needs, in a way the DAG cannot reorder;
- leaves a step with no observable result to verify;
- contradicts itself, or a decision it records. When the plan calls a shape provisional ("a starting point"), changing that shape so the plan's own rules hold is a gap, not a contradiction: record it and go on;
- turns out wrong mid-run: a finding or hand-off note changes a later node's design, not just its code.

To stop, ask specific questions, each naming the plan section, the conflict, and the options you see. Leave running nodes to finish, but merge nothing the answer could change. A gap the repo's own conventions fill is not a reason to stop: fill it and add it to the plan's deviations.

## Orchestrator rules

- You are the only writer of the plan and of `DAG.md`. Sub-agents send hand-off notes in their node's `HANDOFF.md`.
- **Look before deciding** anything visual: open a screenshot of the change before you rule on a layout, spacing or styling finding.
- **Ask for a reply** whenever you message a running sub-agent: tell it to answer by message once it has acted.
- Follow [Process hygiene](IMPLEMENTER.md#process-hygiene) for anything you run yourself.
