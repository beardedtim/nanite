#!/usr/bin/env bash
# Criterion A4: the contract run fails for a route the API offers that no
# client owns, and for a route a client uses that the API does not offer.
# Each probe changes one file, runs `pnpm test:slow`, saves its output, then
# restores the file from a backup and checks it with `cmp`.
#
# Run from the repo root, with Docker running:
#   bash .verification/feat-public-and-authed-shells/adapters/a4-route-probes.sh
# Output: a4-unused-route.log and a4-unoffered-route.log beside this script.
set -uo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
failures=0

replace() {
  node -e '
    const fs = require("node:fs");
    const [file, from, to] = process.argv.slice(1);
    const text = fs.readFileSync(file, "utf8");
    if (!text.includes(from)) { console.error(`not found in ${file}: ${from}`); process.exit(3); }
    fs.writeFileSync(file, text.replace(from, to));
  ' "$1" "$2" "$3"
}

# probe LOG FILE OLD NEW EXPECTED
probe() {
  local out="$here/$1" file="$2" old="$3" new="$4" expected="$5"
  cp "$file" "$tmp/backup"
  {
    echo "# probe: in $file, replace: $old"
    echo "#                  with:    $new"
    echo "# then: pnpm test:slow"
  } >"$out"
  if replace "$file" "$old" "$new" 2>>"$out"; then
    timeout 900 pnpm test:slow >>"$out" 2>&1
    echo "exit=$?" >>"$out"
  else
    echo "SETUP FAILED" >>"$out"
    failures=$((failures + 1))
  fi
  cp "$tmp/backup" "$file"
  if cmp "$tmp/backup" "$file"; then
    echo "restore: cmp identical ($file)" >>"$out"
  else
    echo "restore: DIFFERS ($file)" >>"$out"
    failures=$((failures + 1))
  fi
  echo "== $1"
  grep -F -- "$expected" "$out" | head -3
  if grep -q -F -- "$expected" "$out" && grep -q "^exit=[1-9]" "$out"; then
    echo "PROBE FAILED THE RUN AS EXPECTED"
  else
    echo "PROBE DID NOT FAIL AS EXPECTED"
    failures=$((failures + 1))
  fi
  grep "^restore:" "$out"
}

probe a4-unused-route.log services/api/src/v0/routes.ts \
  "  return routes;" \
  '  routes.get("/unused", (context) => context.json({}, ok));
  return routes;' \
  "GET /v0/unused"

probe a4-unoffered-route.log packages/adapters/http/httpManifestApi.ts \
  'const path = "/v0/manifest";' \
  'const path = "/v0/manifests";' \
  "the client uses a route the API does not offer: GET /v0/manifests"

exit "$failures"
