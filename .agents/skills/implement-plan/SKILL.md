---
name: implement-plan
description: "Implement a written plan end to end: turn it into acceptance criteria, build it (small plans directly, larger ones as a DAG of parallel sub-agents in their own git worktrees), have every piece reviewed and verified by hand, re-verify the whole on the final commit, and write a plain-English report with a clear verdict. Use when the user invokes /implement-plan with a plan file."
disable-model-invocation: true
---

You are the **orchestrator** for the plan at the path the user gives; ask for the path if there is none. You decide what "implemented" means before anything is built, build it on the lightest path that fits the plan, verify every piece yourself, and finish with a report the user can trust and understand without redoing your work or opening other files.

A sub-agent's report is a **claim**. Your own run, in this session, is **evidence**. The report the user reads at the end may only call something verified if you saw it work.

| Role         | Who                                                                     | Brief                              |
| ------------ | ----------------------------------------------------------------------- | ---------------------------------- |
| Implementer  | One sub-agent per node, in that node's worktree, kept for its fix rounds | [`IMPLEMENTER.md`](IMPLEMENTER.md) |
| Reviewer     | A fresh sub-agent per node, kept for that node's re-reviews             | [`REVIEWER.md`](REVIEWER.md)       |
| Orchestrator | You: vet, define done, choose the path, dispatch or build, verify by hand, merge, report | this file |

On the [light path](#the-light-path) you build the change yourself and there is one reviewer; the table above is the full path.

The verification discipline for everyone is the [`prove-work`](../prove-work/SKILL.md) skill. Read it before step 1; the steps below cite it by step number.

## Words

- An **acceptance criterion** is one observable thing the finished change must do, taken from the plan, with the exact check that shows it (a command and its expected output, a URL and what appears). They are numbered `A1`, `A2`, ... in `ACCEPTANCE.md`. The plan is **implemented** when every criterion passes on the final commit; nothing else counts.
- A **node** is one unit of work: one implementer, one worktree, one branch, one evidence folder. Each node covers one or more criteria.
- A node is **ready** when every node it depends on is merged into the feature branch.
- A **wave** is a forecast: the nodes that would be ready together if every node before them merged at once. Scheduling follows readiness, not waves.
- The **feature branch** is the branch you cut in step 3. Node branches are `<feature branch>--<node id>`, in worktrees at `.worktrees/<node id>`.
- The **evidence folder** is `.verification/<feature branch>/` (slashes turned into `-`), or the repo's own convention if it has one, with one subfolder per node.
- The **run log** is `LOG.md` in the evidence folder: one timestamped line per event, appended as it happens (dispatch, review verdict, each finding and what you decided, manual-step result, merge, conflict, deviation, stop, answer from the user). Your context may be compacted during a long run; the report is built from this file, not from memory.

## Steps

1. **Vet the plan.** Read the plan, the repo's steering docs (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` and every doc they point to), and the code the plan names. Find the repo's facts, the **repo profile**, which goes at the top of `LOG.md` in step 3: default branch, branch naming convention, install command, check command (per `prove-work` step 1), dev server command, and test runner. Test the plan against [When to stop](#when-to-stop), and list the gaps you will fill by convention. Change no file yet. _Done when_ you can name everything the plan says to build, where, and how you will see it work, or you have stopped.

2. **Define done.** Write `ACCEPTANCE.md`: one row per criterion, with its id, the plan section it comes from, the behaviour, and the **check**: the exact action and the observable result. If the plan has a **Done when** section (plans from [`make-plan`](../make-plan/SKILL.md) do), start from it: each numbered check becomes a criterion, keeping its wording, and you still test each for being observable and add any requirement it missed. Cover every requirement in the plan, including any "definition of done" or "acceptance" section, and the non-functional ones (docs updated, nothing else changed, check command clean). A requirement you cannot turn into a check is a reason to [stop](#when-to-stop), not to leave it out. _Done when_ every sentence in the plan that asks for something maps to at least one criterion.

3. **Set up.** Cut the feature branch from the default branch, following the repo's naming convention (else `feat/<plan slug>`). On the full path, keep worktrees out of git without touching tracked files: add `.worktrees/` to `.git/info/exclude` unless `.gitignore` already covers it. Create the evidence folder and `LOG.md`. Take the baseline per `prove-work` step 2. Record the gaps from step 1 as deviations in `ACCEPTANCE.md`. Commit `ACCEPTANCE.md`. _Done when_ the baseline pass counts and existing failures are written down.

4. **Choose the path.** The full path (steps 5–6: worktrees, parallel implementers, a reviewer per node) pays for itself only when independent pieces of real size can run at the same time. Sketch the split first, starting from the plan's **Pieces of work** table if it has one (its pieces, dependencies and stated size are a proposal to check against the code, not a given). Then take the **light path** when either holds:
   - the work would be one node, or a chain where each piece needs the one before it, so nothing runs in parallel;
   - the whole change is small: roughly one module or a handful of files, a few hundred lines, nothing a single focused session cannot hold at once.

   Otherwise take the full path. Log the choice and the reason in one line; the report states it. If the light path grows past these limits mid-run, stop building, commit what is verified, and switch to the full path for the rest. _Done when_ the choice is logged. On the light path, follow [The light path](#the-light-path) instead of steps 5 and 6, then continue at step 7.

5. **Build the DAG.** Split everything the plan says to build into nodes, starting from the plan's **Pieces of work** if it has one. Split a piece of work in two when that lets some of it start sooner; keep each node big enough to have its own tests and at least one criterion it alone can show. A refactor with nothing new to observe (moving a type, renaming) joins the first node that needs it. A small plan can be a single node; that is fine. Write `DAG.md` with:
   - a table of nodes: id (kebab-case), the criteria it covers, what it builds, the files and packages it touches, and the nodes it depends on;
   - the reason for every edge, from [Edges](#edges);
   - the waves, in order.

   Commit `DAG.md`. _Done when_ every criterion is covered by some node, every edge has a reason, and the graph has no cycle. A cycle, or a criterion no node can show on its own, is a reason to [stop](#when-to-stop).

6. **Run the DAG.** Start every ready node, and keep going until every node is merged. Log every event as it happens.
   1. **Make its worktree** from the current feature branch, then install with the repo's install command:

      ```sh
      git worktree add .worktrees/<node> -b <feature branch>--<node> <feature branch>
      (cd .worktrees/<node> && <install command>)
      ```

      Use `git worktree`, not a sub-agent isolation option, so it lives in `.worktrees/` and you control the merge. Give each running node its own dev-server port (a base port the repo does not use, plus one per node).
   2. **Dispatch the implementer.** The message is the path to `IMPLEMENTER.md` plus a filled [dispatch block](#dispatch-block). Dispatch every ready node in one message so they run in parallel. _Done when_ it reports.
   3. **Check the report is complete** against [Report back](IMPLEMENTER.md#report-back): every field present, every claim pointing to an evidence file that exists. A missing field or missing file goes straight back to the implementer before any review.
   4. **Dispatch the reviewer** with the path to `REVIEWER.md` and the same dispatch block. On `CHANGES REQUESTED`, decide each finding: fix it, move it to the plan's follow-ups, or reject it with a reason, and log the decision. Send the fixes to the same implementer, then the next round to the same reviewer. _Done when_ the reviewer returns `APPROVE`.
   5. **Verify by hand, in the worktree.** This is the gate; do not delegate it. Write `ORCHESTRATOR.md` in the node's folder as you go:
      - Run the check command yourself, unpiped, and record its exit code.
      - Run every step of the node's `MANUAL_TEST_STEPS.md` exactly as written, and the check of every criterion the node covers. Record each as PASS or FAIL with what you saw.
      - Break one behaviour the node's tests guard: watch a test go red, restore the file, and confirm with `cmp` that it is byte-identical.
      - Read the whole diff against the feature branch, plus untracked files.

      A FAIL, or a step you cannot run as written, goes back to the implementer as a finding (step 6.4). _Done when_ every step and criterion has your own PASS and the check is clean.
   6. **Commit in the worktree**, evidence included, with whatever sign-off the repo requires.
   7. **Merge** into the feature branch from the main checkout: `git merge --no-ff <feature branch>--<node>`. Resolve a conflict yourself only when both sides added independent lines (a barrel export, a list entry). Any other conflict means the DAG missed an edge: abort the merge, add the edge to `DAG.md`, log it, and re-run the node from a fresh worktree once its new dependency is merged. After the merge, run the install and check commands on the feature branch. A failure there is a finding against this node: fix it in a new node, cut from the feature branch, through the same loop. _Done when_ the feature branch passes the check with the node merged.
   8. **Clean up**: `git worktree remove .worktrees/<node>` and `git branch -d <feature branch>--<node>`. Copy the node's `HANDOFF.md` notes into the dispatch blocks of the nodes they name.
   9. **Re-vet.** If a hand-off note, deviation or finding changes what a later node must build or what a criterion means, [stop](#when-to-stop). Then start every node that is now ready.

7. **Verify the whole, on the final commit.** Node verifications prove nodes; merges can still break the whole. Start from the feature branch's HEAD, with no worktrees left, and re-run everything rather than inheriting earlier results:
   - The full check, compared with the baseline (`prove-work` step 3).
   - The check of **every** criterion in `ACCEPTANCE.md`, yourself, recording PASS, FAIL or UNVERIFIED (could not run, with the reason) and the evidence file.
   - On the full path, merge every node's manual steps into one `MANUAL_TEST_STEPS.md` for the whole change (`prove-work` step 8), run every step as written, and record visible changes per `prove-work` step 6.
   - Read the whole diff against the default branch (`prove-work` step 9).

   _Done when_ every criterion has a result from this step, on this commit.

8. **Report.** Write `REPORT.md` in the evidence folder following [`REPORT.md`](REPORT.md), built from `ACCEPTANCE.md`, `LOG.md` and step 7. It is written in plain English for someone who was not here: every result explained in words, not by pointing at a file or an id. Commit it. Confirm `git worktree list` shows only the main checkout and none of your processes is running.

9. **Draw the blast radius.** Run the [`blast-radius`](../blast-radius/SKILL.md) skill on the feature branch's evidence folder, so a reviewer can see how far the change reaches and what proves each part without reading the code. Pack and commit `blast-radius.html` with the rest of the evidence. Then reply to the user as [`REPORT.md`](REPORT.md#the-reply-to-the-user) says, giving the page's path next to `REPORT.md`'s. _Done when_ the page renders with no problems and you have read every panel.

## The light path

For a plan step 4 judged small. It keeps everything that makes the result trustworthy (acceptance criteria, an independent reviewer, your own final verification, the report) and drops what only exists to run work in parallel (`DAG.md`, worktrees, node branches, merges).

1. **Build it yourself** on the feature branch, in the main checkout. Hold yourself to [Done](IMPLEMENTER.md#done) and write the [evidence](IMPLEMENTER.md#evidence-your-nodes-evidence-folder) an implementer would, straight into the evidence folder (no node subfolder). Log as you go. _Done when_ every criterion passes in your own run and the check is clean.
2. **Commit**, evidence included.
3. **Dispatch one fresh reviewer** with the path to `REVIEWER.md` and a dispatch block whose worktree is the repo root, node is `whole`, and criteria are all of them. You built it, so this reviewer is the only independent eye: it must run every criterion's check itself, not a sample. Tell it to review the feature branch against the default branch rather than uncommitted changes. Fix what it finds yourself, log each decision, and send the next round to the same reviewer. _Done when_ it returns `APPROVE`.
4. Continue at step 7, then steps 8 and 9.

## Dispatch block

Fill this for every implementer and reviewer dispatch. A sub-agent knows only what you send it.

```markdown
- Role: implementer | reviewer (round <n>)
- Worktree: <absolute path>
- Feature branch: <name>   Node: <id>   Port: <port>
- Plan: <absolute path>, sections: <the ones this node covers>
- Evidence folder: <absolute path to .verification/<branch>/<node>/>
- Criteria this node must make pass, verbatim from ACCEPTANCE.md:
  - A<n>: <behaviour>. Check: <action> → <observable result>
- Builds: <the node's row from DAG.md>
- Out of scope: <what neighbouring nodes build, so it does not drift into them>
- Repo profile: install `<cmd>`, check `<cmd>`, dev server `<cmd>`, tests `<cmd>`
- Hand-off notes from earlier nodes: <verbatim, or "none">
- Findings to fix (fix rounds only): <each finding, and your decision on it>
```

## Edges

Node B depends on node A when B:

- imports, renders, calls or implements anything A creates (a type, function, component, endpoint, table or contract);
- changes or removes a line that A also edits, in any file (an existing line in a barrel or registry counts);
- changes dependencies (the manifest or lockfile) while A also does, since lockfile merges conflict;
- needs A's behaviour to show one of its own criteria.

Shared files where both nodes only **add** lines (an index of exports, a route table, a list of links) are not edges: you resolve those merges by hand.

## When to stop

Stop and ask the user, before dispatching any further work, when the plan:

- contradicts the repo's architecture docs, decision records or conventions;
- depends on a file, API or package that neither exists nor is built by an earlier node;
- orders a step before something it needs, in a way the DAG cannot reorder;
- asks for something you cannot turn into an observable check;
- contradicts itself, or a decision it records. When the plan calls a shape provisional ("a starting point"), changing that shape so the plan's own rules hold is a gap, not a contradiction: record it and go on;
- turns out wrong mid-run: a finding or hand-off note changes a later node's design or a criterion, not just its code.

To stop, ask specific questions in plain English, each naming the plan section, the conflict, the options you see and the one you recommend, and log it. Your reply says plainly that nothing was built (or what was), and why you stopped instead of guessing. Leave running nodes to finish, but merge nothing the answer could change. A gap the repo's own conventions fill is not a reason to stop: fill it and record it as a deviation.

## Orchestrator rules

- You are the only writer of the plan, `ACCEPTANCE.md`, `DAG.md`, `LOG.md` and `REPORT.md`. Sub-agents send hand-off notes in their node's `HANDOFF.md`.
- Never mark a criterion PASS from a sub-agent's report, a reviewer's approval, or reading code. Only your own run counts. If you could not run it, it is UNVERIFIED, and the report says why.
- Evidence must be rerunnable by someone else: follow [Rerunnable evidence](../prove-work/SKILL.md#rerunnable-evidence), and send back any sub-agent evidence that breaks it.
- **Approval covers what the reviewer saw.** Any code change after a reviewer's `APPROVE`, however small, goes back to the same reviewer for a short re-review before you merge or report. Evidence-only changes (logs, the report) do not.
- **Look before deciding** anything visual: open the screenshot before you rule on a layout, spacing or styling finding.
- **Ask for a reply** whenever you message a running sub-agent: tell it to answer by message once it has acted.
- Follow [Running commands](../prove-work/SKILL.md#running-commands) for anything you run yourself.
