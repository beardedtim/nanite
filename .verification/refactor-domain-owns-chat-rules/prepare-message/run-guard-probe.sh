#!/bin/bash
# Runs guard-probe.test.tsx once inside the app package (bare imports such as
# react resolve only there), then removes the copy. Checks that the worktree
# outside .verification is the same before and after: `git status` plus a
# checksum of every changed or untracked file.
# Usage: bash run-guard-probe.sh   (from anywhere)
set -u
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../.." && pwd)"
copy="$root/apps/web/test/zz-guard-probe.test.tsx"
cd "$root"
snapshot() {
  git status --short -- . ':!.verification'
  git status --short -- . ':!.verification' | awk '{print $2}' | xargs -r sha1sum
}
before="$(snapshot)"
cp "$here/guard-probe.test.tsx" "$copy"
trap 'rm -f "$copy"' EXIT
timeout 300 pnpm --filter @nanite/app-web exec vitest run --reporter=verbose test/zz-guard-probe.test.tsx 2>&1 \
  | sed 's/\x1b\[[0-9;]*m//g' | grep -E "PROBE|✓|×|FAIL|AssertionError|Expected|Received|Tests "
status=${PIPESTATUS[0]}
rm -f "$copy"
echo "vitest exit=$status"
if [ "$before" = "$(snapshot)" ]; then
  echo "worktree outside .verification: unchanged (git status and checksums identical)"
else
  echo "worktree outside .verification: CHANGED"
  status=99
fi
exit $status
