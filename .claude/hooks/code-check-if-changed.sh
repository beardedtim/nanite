#!/usr/bin/env bash
# Stop hook: run `pnpm code-check` only when the branch touches something it checks.
#
# A file counts as changed if it differs from where this branch left main
# (committed or not) or is untracked. If every changed file is docs, CI or
# agent config, the check is skipped.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

base=$(git merge-base HEAD main 2>/dev/null || git rev-parse HEAD)

changed=$(
  {
    git diff --name-only "$base"
    git ls-files --others --exclude-standard
  } | sort -u
)

# Paths that never affect `pnpm code-check`.
skip='^(.*\.md|LICENSE|\.docs/.*|\.verification/.*|\.agents/.*|\.claude/.*|\.github/.*)$'

relevant=$(printf '%s\n' "$changed" | grep -Ev "$skip" | grep -v '^$' || true)

if [ -z "$relevant" ]; then
  exit 0
fi

pnpm code-check || exit 2
