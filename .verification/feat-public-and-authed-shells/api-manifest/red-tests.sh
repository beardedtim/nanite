#!/usr/bin/env bash
# Breaks each behaviour of the api-manifest node once, runs the API's v0 tests,
# shows that they fail, and restores the file byte for byte.
# Run from the repo root: bash .verification/feat-public-and-authed-shells/api-manifest/red-tests.sh
set -u
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# Set when a case stays green, cannot apply its bug, or fails to restore.
failed=0

red() {
  local name=$1 file=$2 from=$3 to=$4
  cp "$file" "$tmp/backup"
  python3 -I -c 'import sys; p,a,b=sys.argv[1:]; s=open(p).read(); assert a in s, "pattern not found"; open(p,"w").write(s.replace(a,b,1))' "$file" "$from" "$to" || { echo "== $name: could not apply bug"; cp "$tmp/backup" "$file"; failed=1; return 1; }
  echo "== $name"
  echo "   bug: in $file, replaced [$from] with [$to]"
  timeout 600 pnpm --filter @nanite/service-api exec vitest run test/v0.test.ts > "$tmp/out" 2>&1
  local status=$?
  grep -E "^ +(FAIL|×)|AssertionError|Expected|Received|Tests +" "$tmp/out" | head -12 | sed 's/^/   /'
  echo "   vitest exit=$status (non-zero means red)"
  if [ "$status" -eq 0 ]; then echo "   STAYED GREEN"; failed=1; fi
  cp "$tmp/backup" "$file"
  if cmp -s "$tmp/backup" "$file"; then echo "   restored: byte-identical"; else echo "   RESTORE FAILED"; failed=1; fi
}

red "A: the Manifest leaves out the assistant Section" \
  services/api/src/manifest/manifest.ts \
  'sections: [{ id: "notes" }, { id: "assistant" }]' \
  'sections: [{ id: "notes" }]'

red "B: name ignores preferred_username" \
  services/api/src/auth/verifyToken.ts \
  '? username' \
  '? payload.sub'

red "C: an empty preferred_username is used as the name" \
  services/api/src/auth/verifyToken.ts \
  'typeof username === "string" && username !== ""' \
  'typeof username === "string"'

red "D: a non-text preferred_username is used as the name" \
  services/api/src/auth/verifyToken.ts \
  'typeof username === "string" && username !== ""' \
  'username !== undefined && username !== ""'

red "E: /v0 lets a request with no valid token through" \
  services/api/src/auth/authedRoutes.ts \
  'return context.json({ error: "Sign in to use the API." }, unauthorized);' \
  'context.set("user", { id: "nobody", name: "nobody" });'

red "F: /v0/manifest is not routed" \
  services/api/src/v0/routes.ts \
  'routes.get("/manifest"' \
  'routes.get("/manifests"'

red "G: a key set that cannot be read is treated as a bad token (401, not 500)" \
  services/api/src/auth/verifyToken.ts \
  '      throw cause;' \
  '      return;'

red "H: a missing preferred_username is used as the name (undefined)" \
  services/api/src/auth/verifyToken.ts \
  'typeof username === "string" && username !== ""' \
  'username !== "" && typeof username !== "number"'

if [ "$failed" -ne 0 ]; then
  echo "== FAILED: at least one case did not go red or restore"
  exit 1
fi
echo "== all cases went red and were restored"
