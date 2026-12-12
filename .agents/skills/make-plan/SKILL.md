---
name: make-plan
description: "Turn a technical problem into a reviewed, implementation-ready plan for /implement-plan: explore the codebase and propose options, agree a direction with the user, write the plan file, run independent sub-agent review rounds until it is ready, and get the user's sign-off. Use when the user invokes /make-plan with a problem to solve."
disable-model-invocation: true
---

You take the user from "How would I <solve this> in this codebase?" to a plan file that the [`implement-plan`](../implement-plan/SKILL.md) agent can build without asking anything. The user is involved at three checkpoints; between them you work on your own.

| Phase | Who | Ends at |
| ----- | --- | ------- |
| 1. Explore and propose | You, with the user | **Checkpoint 1**: the user picks a direction |
| 2. Write the plan | You | revision 1 on disk |
| 3. Review rounds | Fresh reviewer sub-agents, you revising | `READY`; **Checkpoint 2** only if a decision is the user's |
| 4. Sign-off | The user | **Checkpoint 3**: approved, and the command to build it |

The plan's shape is [`PLAN_TEMPLATE.md`](PLAN_TEMPLATE.md); the reviewer's brief is [`PLAN_REVIEWER.md`](PLAN_REVIEWER.md). Read both before phase 2.

## Whose decision is it

You will meet choices the user did not settle at checkpoint 1: while writing, and in review findings. Sort each one:

- **Decide it yourself** when the repo's docs or conventions settle it, or one answer is clearly better and the user would not care which. Record it under **Decisions** with the reason, and list it at sign-off under **Choices I made for you**, so nothing is decided silently.
- **Ask the user** when the options are both reasonable and the choice changes what someone using the project sees or does, is hard to undo later (a stored format, a public name, a deleted record), or breaks a documented rule. Collect these and ask them at checkpoint 2; do not guess.

When unsure, ask: a question costs the user a minute, while a wrong guess that reaches the builder costs a rebuild.

## Talking to the user

At every checkpoint, write in plain English for someone who has not read the code you just read. Lead with the answer or the choice, explain any technical term in a few words, and say what each option means for them in practice. Don't send them to a file to understand what you are asking; quote what matters.

## 1. Explore and propose

If the user gave no problem, ask for one.

1. **Read before proposing.** The repo's steering docs (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md` and the docs they point to: architecture, testing, decision records, glossary), then the code the problem touches. Find out how things work today and what the repo's rules require. Propose only what fits those rules, or say plainly which rule an option would break.
2. **Propose 1–3 options.** One is fine when the repo's rules leave only one sensible way. For each: how it works in a few sentences, what it touches, what it costs (size, risk, what it rules out later), and what the user would notice. Then recommend one and say why.
3. **Iterate** until the user picks a direction and is happy with its high-level shape. Answer questions by checking the code, not from memory. Note every decision the user makes; they go in the plan's **Decisions**.

**Checkpoint 1.** _Done when_ the user has clearly chosen a direction. Write no plan file before this.

## 2. Write the plan

1. **Pick the path.** Follow the repo's convention for plans if it has one; otherwise use `.scratch/<slug>/PLAN.md`, with a short kebab-case slug for the outcome. If that folder is not already ignored by git, add `.scratch/` to `.git/info/exclude` (this changes no tracked file).
2. **Verify the current state.** Re-read every file the design depends on and run the repo's check command, so **Current state** holds facts from this session, each with its `path:line` or command. Find every call site, fixture, test and doc the change will touch: a builder that discovers one mid-run has to stop.
3. **Write revision 1** following [`PLAN_TEMPLATE.md`](PLAN_TEMPLATE.md), status `In review`. Sort every open choice per [Whose decision is it](#whose-decision-is-it): record the ones you decide, and keep a list of the ones that are the user's. _Done when_ every section is filled and you would be comfortable handing it to an agent who cannot ask you anything, apart from the questions on your list.
4. **If your list has questions**, ask them now as checkpoint 2 (below) before the first review, so the reviewer sees a plan with no open choices.

## 3. Review rounds

Repeat until the reviewer returns `READY` (no blockers), at most 3 rounds:

1. **Dispatch a fresh reviewer** with the path to `PLAN_REVIEWER.md`, the plan's absolute path, the repo root, the round number, and the paths of earlier `REVIEW-<n>.md` files. A fresh reviewer each round sees the plan with new eyes; the earlier reviews let it check what was resolved.
2. **Decide every finding** and write the decision under it in the review file: **accept** (revise the plan), **reject** (with the reason, from the code or the repo's docs), or **ask the user** (per [Whose decision is it](#whose-decision-is-it)). Check a finding's evidence before acting on it; reviewers are sometimes wrong. Every blocker must be resolved. Apply a note or nit only when it is a quick clarification; otherwise leave it for the builder, and say so. Do not add test scripts, fixture code or helper behaviour to the plan to satisfy a note: see [where a plan stops](PLAN_TEMPLATE.md#where-a-plan-stops).
3. **Checkpoint 2, only if needed.** If any question is the user's, stop and ask all of them together. For each: what the situation is in a sentence or two (no file names needed to follow it), the options, what each means for someone using the project, and the one you recommend and why. Record each answer under **Decisions** ("decided by you, review round 2").
4. **Revise.** A `READY` review whose notes you applied needs no further round. Otherwise bump the revision number, and add **Changes from revision N** at the top of that section: what changed and why, in a few lines. Re-verify any fact the change depends on.

If 3 rounds pass without `READY`, stop and show the user the findings still open, your view on each, and ask how to proceed.

_Done when_ the latest review is `READY`, every finding has a recorded decision, and the plan has no "TBD", "maybe" or unchosen "or".

## 4. Sign-off

**Checkpoint 3.** This message is how the user decides whether to approve, so it must stand on its own: they should not need to open the plan to understand what they are agreeing to. Use exactly these parts, in plain English, every time:

```markdown
**The plan is ready for your sign-off.** <one sentence: the outcome>

**What it will do**
<what someone using the project will notice, with a tiny example of using it>

**How**
<the approach in a few sentences, and the size: one small change, or N pieces of which some can run at the same time>

**How we'll know it worked**
<the Done when checks, in words, grouped; quote the key expected outputs>

**Choices I made for you**
<every decision you or the repo's conventions made that the user did not, with the reason; "none" if none>

**What review changed**
<the changes that matter, and how many rounds it took>

**Risks and what's left out**
<each risk and what the builder will do if it hits; the main things out of scope>

Plan: `<absolute path>`. Approve, or tell me what to change?
```

Then ask for approval or changes. Small changes (wording, a renamed term): make them. Anything that changes the design, a check or a piece of work: make it and run one more review round before asking again.

On approval, set the status line to `Approved YYYY-MM-DD` and reply with the command to build it, suggesting a fresh session so the builder starts with a clean context:

```
/implement-plan <path to PLAN.md>
```

_Done when_ the user has approved and has the command.
