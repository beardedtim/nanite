#!/usr/bin/env bash
# Saves the shells' screenshots into this folder. Run from the repo root:
#   bash .verification/feat-public-and-authed-shells/web-shells/screenshots.sh
# Copies screenshots.test.tsx into apps/web/test/ for the run, then removes it.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
target="apps/web/test/zz-evidence-screenshots.test.tsx"
cp "$here/screenshots.test.tsx" "$target"
trap 'rm -f "$target"' EXIT
(cd apps/web && timeout 600 pnpm exec vitest run test/zz-evidence-screenshots.test.tsx)
ls -1 "$here"/*.png
