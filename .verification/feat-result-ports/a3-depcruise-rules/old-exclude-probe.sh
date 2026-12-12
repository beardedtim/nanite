#!/usr/bin/env bash
# Adds `import "postgres"` to a non-contract adapter file and cruises it twice:
# with the committed config (postgres-only-in-services fires) and with a2's old
# exclude (it doesn't). Removes the probe and checks git status after.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2
here=.verification/feat-result-ports/a3-depcruise-rules
before=$(git status --porcelain=v1 --untracked-files=all)
probe=packages/adapters/probe.ts
[[ -e $probe ]] && { echo "probe exists" >&2; exit 2; }
printf 'import "postgres";\n' >"$probe"
echo "--- committed config"
npx depcruise apps packages services 2>&1 | grep -E 'error|violations'
echo "exit=${PIPESTATUS[0]}"
echo "--- a2's exclude: (^|/)(node_modules|dist|\\.verification)/"
npx depcruise apps packages services --config "$here/old-exclude.dependency-cruiser.mjs" 2>&1 | grep -E 'error|violations'
echo "exit=${PIPESTATUS[0]}"
rm -f "$probe"
[[ $before == "$(git status --porcelain=v1 --untracked-files=all)" ]] && echo "tree restored" || echo "TREE NOT RESTORED"
