# Plan template

The shape of every `PLAN.md` that [`make-plan`](SKILL.md) writes. It is built for one reader above all: the [`implement-plan`](../implement-plan/SKILL.md) orchestrator, an agent with none of this conversation's context, which will turn the plan into acceptance checks, split it into pieces of work, and stop to ask whenever the plan is vague, contradicts the repo, or asks for something it cannot check. Every section below exists to answer one of its questions before it has to ask.

## Rules for the whole plan

- **Self-contained.** Someone who never saw the conversation can build it. Name files, functions, commands and terms exactly. "As discussed" or "the option we liked" means nothing to the reader.
- **Facts are checked, not remembered.** Everything under **Current state** was read in the code or run in this session, and says where (`path:line`, or the command). Anything not checked is marked _unchecked_.
- **Decided, not open.** A plan going to `implement-plan` has no "maybe", "TBD", "or" between two designs, or "we could". An open question is either decided (and recorded under **Decisions**) or explicitly out of scope.
- **Observable.** Every requirement has a check someone can run: a command and its output, a URL and what appears, a test that must exist and fail without the change. "Feels fast", "clean", "robust" are not checks; turn them into numbers or drop them.
- **Consistent with the repo.** Nothing contradicts the repo's steering docs, architecture docs, decision records or glossary. When the plan must break one, it says so in **Decisions**, names the doc, and includes changing that doc as work.
- **Stops at decisions.** See [Where a plan stops](#where-a-plan-stops).
- **Plain words.** Lead each section with what matters, in short sentences. Use the repo's glossary terms; define any new term in **Design** the first time it appears.

## Where a plan stops

A plan settles **what** gets built and **why**, every choice that would change what someone using the project sees, and how we will know it worked. It does not write the code. The builder is a capable agent, and `implement-plan` has its own reviewer for code and tests; detail the plan scripts for it is detail a plan reviewer can argue about forever.

| Belongs in the plan | Leave to the builder |
| ------------------- | -------------------- |
| Names, signatures and file locations other parts or tests depend on | Function bodies, private helpers, code layout inside a file |
| Every behaviour, including each kind of failure and the exact message or exit code a user sees | How each failure is detected internally |
| What the tests must cover, and at which seam | Test names, fixture code, how a fake server or test helper behaves |
| Checks with exact commands and expected results | Extra checks the builder adds along the way |
| Constraints from the repo's docs | Choices the repo's conventions already settle in an obvious way |

When a reviewer finding would push the plan into the right-hand column, it is a note for the builder, not a revision.

## Template

```markdown
# Plan: <the outcome, in plain words>

Revision <n> · <Draft | In review | Approved YYYY-MM-DD> · Feature branch: `<name>`, cut from `<default branch>`

## Summary

<3–5 sentences: the problem today, what will be true after, the chosen approach and why it beat the alternatives.>

## Goal and scope

**In scope**

- <each thing this plan changes or adds>

**Out of scope**

- <each nearby thing it deliberately leaves alone, with a short reason, so no piece of work drifts into it>

## Current state (verified YYYY-MM-DD)

<The facts about the code today that the design depends on, each with where it was seen: `path:line`, or the command that showed it. Include the repo's check command and its result today, and anything surprising a builder would trip over.>

## Approach

<The chosen option in a paragraph.>

**Options considered:** <each rejected option in one line, and why it lost.>

## Design

<What gets built, organised the way the repo is (by layer, package or component). For each part: what it does, the exact names and signatures that other parts or tests depend on, and the files it lives in. New terms, with their definitions. Rules from the repo's docs that the design must respect, named.>

## Done when

Each line is one observable check. `implement-plan` uses these as its acceptance criteria, so make each one something an agent can run and see pass or fail on its own.

1. <behaviour>. **Check:** <exact command, URL or action> → <exact observable result>
2. ...
n. The repo's check command (`<command>`) exits 0 with no new warnings.

## Pieces of work

How the work splits. `implement-plan` uses this to decide whether to build it directly or run pieces in parallel, so be honest about size and dependencies.

| Piece | Builds | Files | Depends on (why) | Shows checks |
| ----- | ------ | ----- | ---------------- | ------------ |
| `<kebab-id>` | <what> | <files or packages> | <piece ids, each with the reason: imports it, edits the same lines, needs its behaviour; or "none"> | <numbers from Done when> |

Size: <small (one module, a few hundred lines) | large>. <Note any piece that must be its own commit, e.g. a pure rename.>

## Tests

<For each piece: what the tests must cover (each behaviour, failure kind and edge case that matters), at which seam the repo's testing docs prescribe, and which existing tests or fixtures must change. Say what is covered, not how: no test names, fixture code or helper behaviour.>

## Decisions

<Numbered. Each: what was decided, why, and who decided it (the user, at which checkpoint or review round; or the repo's convention, naming the doc).>

## Risks and unknowns

<What might be wrong in this plan, and for each, what the builder should do if it hits it: proceed with a named fallback, or stop and ask.>

## Changes from revision <n-1>

<Newest first: what each review round changed and why. Omit in revision 1.>

## Follow-ups

<Work this plan knowingly leaves for later.>
```
