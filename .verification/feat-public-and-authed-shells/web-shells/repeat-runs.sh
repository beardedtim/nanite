#!/usr/bin/env bash
# Runs the web app's tests five times in a row. From the repo root:
#   bash .verification/feat-public-and-authed-shells/web-shells/repeat-runs.sh
set -u
for i in 1 2 3 4 5; do
  echo "### run $i: pnpm --filter @nanite/app-web test"
  out="$(timeout 600 pnpm --filter @nanite/app-web test 2>&1)"
  status=$?
  grep -E "Test Files|Tests |×|FAIL" <<< "$out"
  echo "exit=$status"
done
