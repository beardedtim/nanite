#!/usr/bin/env bash
# Fix round 1: the adapters' known-Section list must fail to compile when
# `SectionId` gains an ID the list leaves out. Adds "calendar" to `SectionId`
# (backup in `mktemp -d`, restored and checked with `cmp`), runs the adapters'
# type check, and saves its output.
# Run from the repo root:
#   bash .verification/feat-public-and-authed-shells/adapters/section-list-probe.sh
# Output: section-list-probe.log beside this script.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
log="$here/section-list-probe.log"
file=packages/use-cases/manifest/manifest.ts
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp "$file" "$tmp/backup"
{
  echo "# probe: in $file, SectionId gains \"calendar\""
  echo '# then: pnpm --filter @nanite/adapters check:types'
} >"$log"
node -e '
  const fs = require("node:fs");
  const [file, from, to] = process.argv.slice(1);
  const text = fs.readFileSync(file, "utf8");
  if (!text.includes(from)) { console.error(`not found: ${from}`); process.exit(3); }
  fs.writeFileSync(file, text.replace(from, to));
' "$file" 'export type SectionId = "notes" | "assistant";' 'export type SectionId = "notes" | "assistant" | "calendar";' 2>>"$log"
grep -n "export type SectionId" "$file" >>"$log"
timeout 300 pnpm --filter @nanite/adapters check:types >>"$log" 2>&1
code=$?
echo "check:types exit=$code" >>"$log"
cp "$tmp/backup" "$file"
if cmp "$tmp/backup" "$file"; then echo "restore: cmp identical ($file)" >>"$log"; else echo "restore: DIFFERS" >>"$log"; fi
grep -E "error TS|exit=|restore" "$log"
[ "$code" -ne 0 ] && cmp -s "$tmp/backup" "$file"
