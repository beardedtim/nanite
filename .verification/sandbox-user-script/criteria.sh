#!/usr/bin/env bash
# Runs the command-line checks of ACCEPTANCE.md (A1-A11, A14-A15) and prints what
# each shows. Run from the repo root: bash .verification/sandbox-user-script/criteria.sh
# Needs git, sbx (for A8; skipped without it) and `script` from util-linux (A14).
# Creates no sandbox: every launch below is refused or fails before `git fetch`.
set -u
cd "$(dirname "$0")/../.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
section() { printf '\n===== %s =====\n' "$1"; }

section "A1 the skill is gone (expect ok)"
test ! -e .agents/skills/sandbox-plan && test ! -L .claude/skills/sandbox-plan && echo ok

section "A2 AGENTS.md has no sandbox mention (expect no output, exit=1)"
grep -n -i -E 'sandbox|NANITE_SANDBOX' AGENTS.md; echo "exit=$?"

section "A3 moved with history"
echo "--- git ls-files scripts/sandbox (expect the four files):"; git ls-files scripts/sandbox
echo "--- git ls-files .agents/sandbox (expect nothing):"; git ls-files .agents/sandbox
test -x scripts/sandbox/run.sh && echo ok
echo "--- history through the move (expect commits from before it):"
git log --follow --format='%h %s' -- scripts/sandbox/run.sh | tail -3

section "A4 no stale references (expect no output)"
git grep -n -E '\.agents/sandbox|sandbox-plan|NANITE_SANDBOX|--attach|stream-json' -- . ':!.verification'; echo "git-grep-exit=$?"

section "A5 parses (expect ok)"
bash -n scripts/sandbox/run.sh && echo ok

section "A6 usage (expect the two forms, no --attach, exit=2)"
scripts/sandbox/run.sh 2>&1; echo "exit=$?"

section "A7 --attach rejected (expect the usage's first line, exit=2)"
scripts/sandbox/run.sh --attach x 2>&1 | head -1; echo "exit=${PIPESTATUS[0]}"

section "A8 no terminal: refused before anything happens"
if command -v sbx >/dev/null; then
  sbx ls > "$T/before"; scripts/sandbox/run.sh AGENTS.md </dev/null 2>&1 | cat; echo "exit=${PIPESTATUS[0]}"; sbx ls > "$T/after"; diff "$T/before" "$T/after" && echo unchanged
else
  echo "(sbx not installed: message and exit only)"
  scripts/sandbox/run.sh AGENTS.md </dev/null 2>&1 | cat; echo "exit=${PIPESTATUS[0]}"
fi

section "A9 sbxenv.yaml (expect 0, then both lines)"
grep -c NANITE_SANDBOX scripts/sandbox/sbxenv.yaml
grep -nE '^  path: \.\./\.\.$|source: \./nanite-dev$' scripts/sandbox/sbxenv.yaml

section "A10 prettier ignores scripts/ (expect one line, then 0a)"
grep -nx 'scripts/' .prettierignore
tail -c1 .prettierignore | od -An -tx1

section "A11 CODEOWNERS (expect the /scripts/ line to come before the '# This file' line)"
grep -nE '^/scripts/ +@beardedtim$' .github/CODEOWNERS
grep -n '^# This file' .github/CODEOWNERS

section "A14 guard order and scope"
echo "--- missing plan, no terminal (expect the interactive message, not 'plan not found', exit=2):"
scripts/sandbox/run.sh does-not-exist.md </dev/null 2>&1; echo "exit=$?"
echo "--- stdin a terminal, stdout a pipe (expect the interactive message, exit=2):"
script -qec 'bash -c "scripts/sandbox/run.sh AGENTS.md | cat; exit \${PIPESTATUS[0]}"' /dev/null; echo "exit=$?"
echo "--- both a terminal, missing plan (guard lets it through: expect 'plan not found', exit=1):"
script -qec 'scripts/sandbox/run.sh does-not-exist.md' /dev/null; echo "exit=$?"
echo "--- --finish needs no terminal (expect usage, exit=2, from --finish's own argument check):"
scripts/sandbox/run.sh --finish x y </dev/null 2>&1 | head -1; echo "exit=${PIPESTATUS[0]}"

section "A15 removed headless pieces (expect no output)"
grep -nE 'claude -p|jq|headless|"log:|\$log|log_path' scripts/sandbox/run.sh; echo "grep-exit=$?"
