#!/usr/bin/env bash
# Breaks the terminal guard in run.sh and shows the guard check going red, then
# restores the file and checks it is byte-identical. Run from the repo root:
#   bash .verification/sandbox-user-script/red-tests.sh
# Uses a plan that does not exist, so the broken script stops at "plan not found"
# before `git fetch` or any sbx call.
set -u
cd "$(dirname "$0")/../.."
T=$(mktemp -d)
f=scripts/sandbox/run.sh
cp -p "$f" "$T/run.sh"
trap 'cp -p "$T/run.sh" "$f"; rm -rf "$T"' EXIT

check() { scripts/sandbox/run.sh does-not-exist.md </dev/null 2>&1; echo "exit=$?"; }

echo "--- intact (expect the interactive message, exit=2):"; check
sed -i 's/\[\[ -t 0 && -t 1 \]\] ||/true ||/' "$f"
echo "--- guard removed: $(grep -c 'true || { echo "run.sh is interactive' "$f") line changed"
echo "--- broken (red: expect 'plan not found', exit=1):"; check
cp -p "$T/run.sh" "$f"
cmp "$T/run.sh" "$f" && echo "restored: byte-identical"
echo "--- after restore (expect the interactive message, exit=2):"; check
