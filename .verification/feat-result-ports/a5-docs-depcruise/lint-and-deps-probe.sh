#!/usr/bin/env bash
# Writes one temporary file, runs `pnpm check:deps` and `pnpm check:lint`, prints each
# exit code and the rule names each reports, then deletes the file and checks that
# `git status` is unchanged.
# Usage: lint-and-deps-probe.sh FILE CONTENT   (CONTENT may hold \n)
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2
file=$1 content=$2
[[ -e $file ]] && { echo "refusing: $file exists"; exit 2; }
before=$(git status --porcelain=v1 --untracked-files=all)
printf '%b\n' "$content" >"$file"
echo "probe: $file"
sed 's/^/  | /' "$file"
deps=$(timeout 300 pnpm check:deps 2>&1); dexit=$?
lint=$(timeout 300 pnpm check:lint 2>&1); lexit=$?
rm -f "$file"
echo "check:deps exit=$dexit"
echo "  dependency-cruiser rules: $(echo "$deps" | sed -n 's/^ *error \([a-z-]*\):.*/\1/p' | sort -u | tr '\n' ' ')"
echo "check:lint exit=$lexit"
echo "  biome rules: $(echo "$lint" | grep -oE 'lint/[a-zA-Z]+/[a-zA-Z]+|plugin' | sort -u | tr '\n' ' ')"
after=$(git status --porcelain=v1 --untracked-files=all)
[[ $before == "$after" ]] && echo "tree restored: git status unchanged" || { echo "TREE CHANGED"; exit 3; }
