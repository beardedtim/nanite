#!/usr/bin/env bash
# Stop hook: run `pnpm code-check` only when the branch touches something it checks.
#
# A file counts as changed if it differs from where this branch left main
# (committed or not) or is untracked. Files matching a pattern in
# code-check-skip.txt are ignored; if nothing is left, the check is skipped.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

skip_file=.claude/hooks/code-check-skip.txt
pathspec=(.)
while IFS= read -r line || [ -n "$line" ]; do
  line="${line%%#*}"
  line="$(printf '%s' "$line" | xargs)"
  [ -n "$line" ] && pathspec+=(":(exclude,glob)$line")
done < "$skip_file"

base=$(git merge-base HEAD main 2>/dev/null || git rev-parse HEAD)

relevant=$(
  {
    git diff --name-only "$base" -- "${pathspec[@]}"
    git ls-files --others --exclude-standard -- "${pathspec[@]}"
  } | sort -u
)

if [ -z "$relevant" ]; then
  exit 0
fi

pnpm code-check || exit 2
