#!/usr/bin/env bash
# Breaks each behaviour the adapters node added, one at a time, runs the test
# that guards it, and checks it goes red. Every file is restored from a backup
# and checked byte-identical with `cmp`.
#
# Run from the repo root: bash .verification/feat-public-and-authed-shells/adapters/red-tests.sh
# The contract runs need Docker running. Output: red-tests.log beside this script.
set -uo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
log="$here/red-tests.log"
pkg=packages/adapters
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
: >"$log"
failures=0

# replace FILE OLD NEW: replaces the first OLD in FILE; fails if OLD is absent.
replace() {
  node -e '
    const fs = require("node:fs");
    const [file, from, to] = process.argv.slice(1);
    const text = fs.readFileSync(file, "utf8");
    if (!text.includes(from)) { console.error(`not found in ${file}: ${from}`); process.exit(3); }
    fs.writeFileSync(file, text.replace(from, to));
  ' "$1" "$2" "$3"
}

# red LABEL PROJECT TESTFILE FILE OLD NEW
red() {
  local label="$1" project="$2" testfile="$3" file="$4" old="$5" new="$6"
  local backup="$tmp/backup"
  cp "$file" "$backup"
  {
    echo "=================================================================="
    echo "## $label"
    echo "bug: in $file, replace: $old"
    echo "             with:    $new"
    echo "test: vitest --project $project $testfile"
  } >>"$log"
  if ! replace "$file" "$old" "$new" 2>>"$log"; then
    echo "RESULT: SETUP FAILED (mutation did not apply)" >>"$log"
    failures=$((failures + 1))
  else
    local out="$tmp/out"
    (cd "$pkg" && timeout 300 pnpm exec vitest run --project "$project" "$testfile") >"$out" 2>&1
    local code=$?
    grep -E "(×|FAIL|AssertionError|Error:|^\s+[-+] |Tests )" "$out" | head -25 >>"$log"
    if [ "$code" -ne 0 ]; then
      echo "RESULT: RED (exit=$code)" >>"$log"
    else
      echo "RESULT: STILL GREEN (exit=0)" >>"$log"
      failures=$((failures + 1))
    fi
  fi
  cp "$backup" "$file"
  if cmp "$backup" "$file"; then
    echo "restore: cmp identical" >>"$log"
  else
    echo "restore: DIFFERS" >>"$log"
    failures=$((failures + 1))
  fi
}

# --- createOidcAccessToken (browser) ----------------------------------------
f=$pkg/oidc/oidcAccessToken.ts
t=oidc/oidcAccessToken.test.ts
red "token: sends something other than the stored User's token" browser "$t" "$f" \
  "return user.access_token;" 'return "not-the-token";'
red "token: a missing User is not treated as no token" browser "$t" "$f" \
  "user === null || " ""
red "token: an expired token is still sent" browser "$t" "$f" \
  "user.expired === true" "user.expired === 'never'"
red "token: a getUser that rejects escapes" browser "$t" "$f" \
  "} catch {" "} catch (cause) { throw cause;"
red "token (real manager): reads another field than access_token" browser oidc/oidcManager.test.ts "$f" \
  "return user.access_token;" "return user.profile as string;"

# --- createInMemoryManifestApi (browser) ------------------------------------
f=$pkg/memory/inMemoryManifestApi.ts
t=memory/inMemoryManifestApi.test.ts
red "memory: default Manifest is not the test User's" browser "$t" "$f" \
  "return ok(manifestFor(testUser));" 'return ok(manifestFor({ id: "x", name: "x" }));'
red "memory: no signed-in User still answers a Manifest" browser "$t" "$f" \
  'err({ kind: "unauthorized", detail: "No User is signed in." })' "ok(manifestFor(testUser))"
red "memory: currentUser wins over a fixed manifest" browser "$t" "$f" \
  "if (fixed !== undefined) {" "if (fixed !== undefined && options.currentUser === undefined) {"
red "memory: failing is ignored" browser "$t" "$f" \
  "if (failing !== undefined) {" "if (failing !== undefined && calls < 0) {"
red "memory: succeed() does not stop failing" browser "$t" "$f" \
  "failing = undefined;" ""
red "memory: holding does not hold" browser "$t" "$f" \
  "if (holding) {" "if (holding && calls < 0) {"
red "memory: release() does not stop holding later loads" browser "$t" "$f" \
  "holding = false;" ""
red "memory: calls is not counted" browser "$t" "$f" \
  "calls += 1;" ""
red "memory: answers the stored Manifest itself, not a copy" browser "$t" "$f" \
  "return ok(structuredClone(fixed));" "return ok(fixed);"
red "memory: keeps the caller's Manifest itself, not a copy" browser "$t" "$f" \
  ": structuredClone(options.manifest);" ": options.manifest;"

# --- createHttpManifestApi (contract, needs Docker) -------------------------
f=$pkg/http/httpManifestApi.ts
t=http/httpManifestApi.contract.test.ts
red "http: token sent under another scheme than Bearer" contract "$t" "$f" \
  'authorization: `Bearer ${token}`' 'authorization: `Token ${token}`'
red "http: a request is sent with no token" contract "$t" "$f" \
  "if (token === undefined) {" 'if (token === "never") {'
red "http: 401 and other statuses swapped" contract "$t" "$f" \
  "response.status === unauthorized" "response.status !== unauthorized"
red "http: a fetch that rejects escapes" contract "$t" "$f" \
  "} catch (cause) {
        return err({
          kind: \"unavailable\",
          detail: \`GET \${path} could not be sent" \
  "} catch (cause) { throw cause;
        return err({
          kind: \"unavailable\",
          detail: \`GET \${path} could not be sent"
red "http: a body that fails while read is not unavailable" contract "$t" "$f" \
  "kind: \"unavailable\",
      detail: \`GET \${path} could not be read" \
  "kind: \"unreadable\",
      detail: \`GET \${path} could not be read"
red "http: a body that is not JSON is not unreadable" contract "$t" "$f" \
  "kind: \"unreadable\",
      detail: \`\${cannotRead}: the body is not JSON.\`" \
  "kind: \"unavailable\",
      detail: \`\${cannotRead}: the body is not JSON.\`"
red "http: the schema takes an empty name" contract "$t" "$f" \
  "name: z.string().min(1)" "name: z.string()"
red "http: unknown Section IDs are kept" contract "$t" "$f" \
  "return known.success ? [known.data] : [];" "return [id as never];"
red "http: repeated Sections are kept" contract "$t" "$f" \
  "...new Set(" "...Array.from("
red "http: trailing slashes on baseUrl are kept" contract "$t" "$f" \
  "const root = apiRoot(baseUrl);" "const root = baseUrl;"

# --- Route ownership (contract, needs Docker) -------------------------------
f=$pkg/http/test/routeOwners.ts
red "owners: the map claims a route the API does not offer" contract http/routes.contract.test.ts "$f" \
  '"GET /v0/manifest": "manifest",' '"GET /v0/manifest": "manifest",
  "GET /v0/gone": "manifest",'
red "owners: notes owns a route its adapter never uses" contract http/httpNotesRepository.contract.test.ts "$f" \
  '"GET /v0/manifest": "manifest",' '"GET /v0/manifest": "notes",'
red "owners: manifest owns a route its adapter never uses" contract http/httpManifestApi.contract.test.ts "$f" \
  '"GET /notes": "notes",' '"GET /notes": "manifest",'

echo "==================================================================" >>"$log"
echo "not red or not restored: $failures" >>"$log"
grep -c "^RESULT: RED" "$log" | sed 's/^/red: /' >>"$log"
tail -2 "$log"
exit "$failures"
