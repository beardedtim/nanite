#!/usr/bin/env bash
# Breaks each behaviour this node adds with one deliberate bug, runs the test
# that guards it, and restores the file from a backup, checking with cmp that
# it is byte-identical. Output: red-runs.log (see red-tests.md).
#
# Run from anywhere: bash .verification/feat-web-auth/oidc-adapter/red-runs.sh
set -u

root="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$root" || exit 2
evidence=".verification/feat-web-auth/oidc-adapter"
backup="$(mktemp)"
trap 'rm -f "$backup"' EXIT

failures=0

# red <name> <file> <old> <new> <command...>
# <old> is replaced by <new> and must match exactly once. An <old> starting
# with "RE:" is a Python regex (DOTALL), and <new> its replacement.
red() {
  local name="$1" file="$2" old="$3" new="$4"
  shift 4
  echo
  echo "=== $name"
  echo "--- bug in $file: replace"
  printf '%s\n' "$old" | sed 's/^/      - /'
  printf '%s\n' "$new" | sed 's/^/      + /'
  cp "$file" "$backup"
  OLD="$old" NEW="$new" python3 - "$file" <<'EOF' || { echo "MUTATION NOT APPLIED"; failures=$((failures + 1)); return; }
import os, re, sys
path = sys.argv[1]
text = open(path).read()
old, new = os.environ["OLD"], os.environ["NEW"]
if old.startswith("RE:"):
    pattern = re.compile(old[3:], re.DOTALL)
    if len(pattern.findall(text)) != 1:
        sys.exit(f"expected exactly one match, found {len(pattern.findall(text))}")
    open(path, "w").write(pattern.sub(new, text, count=1))
else:
    if text.count(old) != 1:
        sys.exit(f"expected exactly one match, found {text.count(old)}")
    open(path, "w").write(text.replace(old, new))
EOF
  local output status
  output="$("$@" 2>&1)"
  status=$?
  cp "$backup" "$file"
  printf '%s\n' "$output" | grep -E "FAIL|×|✗|AssertionError|Expected|Received|expected|Tests |Test Files|OK |all cases|case\(s\)" | head -40 | sed 's/^/    | /'
  if [[ $status -eq 0 ]]; then
    echo "--- STAYED GREEN (exit 0): the test does not guard this behaviour"
    failures=$((failures + 1))
  else
    echo "--- RED (exit $status)"
  fi
  if cmp -s "$file" "$backup"; then
    echo "--- restored: cmp says $file is byte-identical to the backup"
  else
    echo "--- RESTORE FAILED for $file"
    failures=$((failures + 1))
  fi
}

adapters_test() {
  timeout 300 pnpm --filter @nanite/adapters exec vitest run --project browser "$@"
}

red "the name falls back to sub" \
  packages/adapters/oidc/toSignedInUser.ts \
  'name: profile.preferred_username ?? profile.sub,' \
  'name: profile.preferred_username ?? "",' \
  adapters_test oidc/toSignedInUser.test.ts

red "an empty sub is refused" \
  packages/adapters/oidc/toSignedInUser.ts \
  'sub: z.string().min(1),' \
  'sub: z.string(),' \
  adapters_test oidc/toSignedInUser.test.ts

red "storedUser is undefined when no User is stored" \
  packages/adapters/oidc/oidcIdentity.ts \
  'if (user === null || user.expired === true) {
        return;' \
  'if (user === null || user.expired === true) {
        return { id: "", name: "" };' \
  adapters_test oidc/oidcIdentity.test.ts

red "an expired stored User counts as none" \
  packages/adapters/oidc/oidcIdentity.ts \
  'if (user === null || user.expired === true) {' \
  'if (user === null) {' \
  adapters_test oidc/oidcIdentity.test.ts oidc/oidcManager.test.ts

red "returnTo goes out in state" \
  packages/adapters/oidc/oidcIdentity.ts \
  'manager.signinRedirect({ state: returnTo })' \
  'manager.signinRedirect({ state: "/" })' \
  adapters_test oidc/oidcIdentity.test.ts

red "returnTo comes back from the callback's state" \
  packages/adapters/oidc/oidcIdentity.ts \
  'returnTo: typeof user.state === "string" ? user.state : home,' \
  'returnTo: home,' \
  adapters_test oidc/oidcIdentity.test.ts

red "returnTo is / when the callback carries no state" \
  packages/adapters/oidc/oidcIdentity.ts \
  'returnTo: typeof user.state === "string" ? user.state : home,' \
  'returnTo: typeof user.state === "string" ? user.state : "",' \
  adapters_test oidc/oidcIdentity.test.ts

red "the callback is handled once per URL (StrictMode)" \
  packages/adapters/oidc/oidcIdentity.ts \
  'if (handled?.url !== url) {' \
  'if (true) {' \
  adapters_test oidc/oidcIdentity.test.ts

red "a callback at a new URL is handled afresh" \
  packages/adapters/oidc/oidcIdentity.ts \
  'if (handled?.url !== url) {' \
  'if (handled === undefined) {' \
  adapters_test oidc/oidcIdentity.test.ts

red "the callback's profile goes through toSignedInUser" \
  packages/adapters/oidc/oidcIdentity.ts \
  'user: toSignedInUser(user.profile),' \
  'user: { id: "user-1", name: "alice" },' \
  adapters_test oidc/oidcIdentity.test.ts

red "endSession removes the User when signoutRedirect rejects" \
  packages/adapters/oidc/oidcIdentity.ts \
  '      } finally {
        // The library removes the User before it fetches the provider'"'"'s
        // metadata; this also covers a failure before that point.
        await manager.removeUser();
      }' \
  '      } finally {
        // The library removes the User before it fetches the provider'"'"'s
        // metadata; this also covers a failure before that point.
      }' \
  adapters_test oidc/oidcIdentity.test.ts

red "endSession signs out at the provider" \
  packages/adapters/oidc/oidcIdentity.ts \
  'await manager.signoutRedirect();' \
  'await Promise.resolve();' \
  adapters_test oidc/oidcIdentity.test.ts

red "the real manager keeps the session in sessionStorage" \
  packages/adapters/oidc/oidcManager.ts \
  'store: globalThis.sessionStorage' \
  'store: globalThis.localStorage' \
  adapters_test oidc/oidcManager.test.ts

red "lint: use-cases may not import oidc-client-ts" \
  biome.jsonc \
  'RE:("includes": \["packages/use-cases/\*\*"\],.*?)\s*\{\s*"group": \["oidc-client-ts", "oidc-client-ts/\*\*"\],\s*"message": "[^"]*",\s*\},' \
  '\1' \
  timeout 300 bash "$evidence/plant-oidc-imports.sh"

red "lint: components may not import oidc-client-ts" \
  biome.jsonc \
  'RE:("includes": \["packages/components/\*\*"\],.*?)\s*\{\s*"group": \["oidc-client-ts", "oidc-client-ts/\*\*"\],\s*"message": "[^"]*",\s*\},' \
  '\1' \
  timeout 300 bash "$evidence/plant-oidc-imports.sh"

red "lint: widgets and features may not import oidc-client-ts" \
  biome.jsonc \
  'RE:("includes": \["packages/widgets/\*\*", "packages/features/\*\*"\],.*?)\s*\{\s*"group": \["oidc-client-ts", "oidc-client-ts/\*\*"\],\s*"message": "[^"]*",\s*\},' \
  '\1' \
  timeout 300 bash "$evidence/plant-oidc-imports.sh"

red "lint: apps may not import oidc-client-ts" \
  biome.jsonc \
  'RE:("includes": \["apps/\*\*", "packages/\*\*"\],.*?)\s*\{\s*"group": \["oidc-client-ts", "oidc-client-ts/\*\*"\],\s*"message": "[^"]*",\s*\},' \
  '\1' \
  timeout 300 bash "$evidence/plant-oidc-imports.sh"

red "lint: adapters may import oidc-client-ts" \
  biome.jsonc \
  '      // the apps/** + packages/** one for their files, leaves its ban out.
      "includes": ["packages/adapters/**"],
      "linter": {
        "rules": {
          "style": {
            "noRestrictedImports": {
              "level": "error",
              "options": {
                "paths": {' \
  '      // the apps/** + packages/** one for their files, leaves its ban out.
      "includes": ["packages/adapters/**"],
      "linter": {
        "rules": {
          "style": {
            "noRestrictedImports": {
              "level": "error",
              "options": {
                "paths": {
                  "oidc-client-ts": "red run: banned in adapters too",' \
  timeout 300 bash "$evidence/plant-oidc-imports.sh"

echo
if [[ $failures -eq 0 ]]; then
  echo "every bug went red and every file was restored"
  exit 0
fi
echo "$failures problem(s)"
exit 1
