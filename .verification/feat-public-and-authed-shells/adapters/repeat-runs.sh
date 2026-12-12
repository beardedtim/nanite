#!/usr/bin/env bash
# Runs the adapters' unit tests and the slow contract run three times each,
# since the in-memory holding tests and the contract tests are async.
# Run from the repo root, with Docker running:
#   bash .verification/feat-public-and-authed-shells/adapters/repeat-runs.sh
# Output: repeat-runs.log beside this script (summary lines; exit per run).
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
log="$here/repeat-runs.log"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
: >"$log"
bad=0
for i in 1 2 3; do
  timeout 300 pnpm --filter @nanite/adapters test >"$tmp/out" 2>&1
  code=$?
  { echo "### unit run $i: pnpm --filter @nanite/adapters test"; grep -E "Test Files|Tests |FAIL|×" "$tmp/out"; echo "exit=$code"; } >>"$log"
  [ "$code" -eq 0 ] || bad=$((bad + 1))
done
for i in 1 2 3; do
  timeout 900 pnpm test:slow >"$tmp/out" 2>&1
  code=$?
  { echo "### slow run $i: pnpm test:slow"; grep -E "Test Files|Tests |FAIL|×" "$tmp/out"; echo "exit=$code"; } >>"$log"
  [ "$code" -eq 0 ] || bad=$((bad + 1))
done
echo "failed runs: $bad" >>"$log"
cat "$log"
exit "$bad"
