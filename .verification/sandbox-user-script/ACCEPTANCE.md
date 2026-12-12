# Acceptance: sandbox-user-script

Plan: `.scratch/sandbox-user-script/PLAN.md`, revision 1. The plan is implemented when every row
passes on the final commit. A1–A13 keep the plan's **Done when** wording; A14–A17 cover
requirements in Scope and Design that Done when does not check on its own.

| Id  | Plan section | Behaviour | Check |
| --- | ------------ | --------- | ----- |
| A1 | Done when 1 | The skill is gone. | `test ! -e .agents/skills/sandbox-plan && test ! -L .claude/skills/sandbox-plan && echo ok` → `ok` |
| A2 | Done when 2 | `AGENTS.md` does not mention the sandbox. | `grep -n -i -E 'sandbox\|NANITE_SANDBOX' AGENTS.md` → no output, exit 1 |
| A3 | Done when 3 | The files moved with history. | `git ls-files scripts/sandbox` → exactly the four files; `git ls-files .agents/sandbox` → nothing; `test -x scripts/sandbox/run.sh && echo ok` → `ok`; `git log --follow --oneline scripts/sandbox/run.sh` reaches commits from before the move. |
| A4 | Done when 4 | No reference to the old path, the skill or the removed mode is left. | `git grep -n -E '\.agents/sandbox\|sandbox-plan\|NANITE_SANDBOX\|--attach\|stream-json' -- . ':!.verification'` → no output |
| A5 | Done when 5 | `run.sh` parses. | `bash -n scripts/sandbox/run.sh && echo ok` → `ok` |
| A6 | Done when 6 | Usage shows only the two forms. | `scripts/sandbox/run.sh 2>&1; echo "exit=$?"` → header with `scripts/sandbox/run.sh [--base <ref>] <plan-path>` and `scripts/sandbox/run.sh --finish <sandbox>`, no `--attach`, `exit=2` |
| A7 | Done when 7 | `--attach` is rejected. | `scripts/sandbox/run.sh --attach x 2>&1 \| head -1; echo "exit=${PIPESTATUS[0]}"` → the usage's first line, `exit=2` |
| A8 | Done when 8 | Launching without a terminal is refused before anything happens. | `sbx ls > $T/before; scripts/sandbox/run.sh AGENTS.md </dev/null 2>&1 \| cat; echo "exit=${PIPESTATUS[0]}"; sbx ls > $T/after; diff $T/before $T/after && echo unchanged` → `run.sh is interactive: run it from your own terminal`, `exit=2`, `unchanged` |
| A9 | Done when 9 | `sbxenv.yaml` no longer sets `NANITE_SANDBOX`; its paths still resolve. | `grep -c NANITE_SANDBOX scripts/sandbox/sbxenv.yaml` → `0`; `grep -nE '^  path: \.\./\.\.$\|source: \./nanite-dev$' scripts/sandbox/sbxenv.yaml` → both lines |
| A10 | Done when 10 | Prettier ignores `scripts/`. | `grep -nx 'scripts/' .prettierignore` → one line; `tail -c1 .prettierignore \| od -An -tx1` → ` 0a` |
| A11 | Done when 11 | CODEOWNERS covers it. | `grep -nE '^/scripts/ +@beardedtim$' .github/CODEOWNERS` → one line, above the `# This file` block |
| A12 | Done when 12 | Manual interactive run opens the session, then prints PASS/FAIL and fetched branches. | The user, on their machine, from their own terminal. Not runnable by an agent (the guard refuses it). Expected UNVERIFIED. |
| A13 | Done when 13 | Format clean; code-check passes, no new warnings. | `pnpm fmt` → `git status` unchanged; `pnpm code-check` → exit 0, no warnings |
| A14 | Design › run.sh | The guard sits right after the argument-count check, so a missing plan and no terminal never compete, and `--finish` needs no terminal; a stdout pipe is refused too. | `scripts/sandbox/run.sh does-not-exist.md </dev/null` → the interactive message (not `plan not found`), exit 2; `script -qc 'scripts/sandbox/run.sh AGENTS.md \| cat' /dev/null` → interactive message, exit 2; `scripts/sandbox/run.sh --finish x y` → usage, exit 2 (reaches `--finish` parsing without a terminal). |
| A15 | Design › run.sh | Headless branch, `$log`, `log:` line and `jq` print are gone; the detach lines are unchanged and keep `$0`; the prompt keeps `SANDBOX_PROMPT`; header comment drops "headless"/stream-json and keeps the checks and fetch text, with the Ctrl-\ text in the launch description. | `grep -nE 'claude -p\|jq\|headless\|"log:\|\$log' scripts/sandbox/run.sh` → nothing; read the diff of `run.sh` against `main`. |
| A16 | Design › sbxenv.yaml, Repo files | `sbxenv.yaml` line 1 reads "for running plans on nanite interactively"; `AGENTS.md` `## Workflow` holds only the workflow line; `.prettierignore` block comment; CODEOWNERS comment. | Read each diff. |
| A17 | Scope; Out of scope | Nothing outside the plan changed; `nanite-dev/` is unchanged. | `git diff --stat main...HEAD` lists only planned files plus evidence; `git diff -M --stat=200 main...HEAD` shows both `nanite-dev/` files as `{.agents => scripts}` renames with 0 lines changed (a path filter hides the rename source, so it is not used). |

## Deviations

- Run on the host checkout instead of through the sandbox, as the user asked.
- `pnpm test:slow` is not part of done: no service or adapter changes (`.docs/CODING_WORKFLOW.md`).
