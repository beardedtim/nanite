#!/usr/bin/env bash
# Plants one-line files that import oidc-client-ts (and a few regression
# imports) across the layers, lints each with Biome, and checks that each is
# refused or accepted as biome.jsonc intends. Every planted file is removed on
# exit, whatever happens.
#
# Run from anywhere: bash .verification/feat-web-auth/oidc-adapter/plant-oidc-imports.sh
# Prints one OK/FAIL line per case and exits 0 only when every case is OK.
set -u

root="$(cd "$(dirname "$0")/../../.." && pwd)"
cd "$root" || exit 2

planted=()
cleanup() {
  for file in "${planted[@]}"; do
    rm -f "$file"
  done
}
trap cleanup EXIT

oidc_message="The OIDC client belongs to @nanite/adapters."
ui_message="use-cases and adapters are UI-free."
hono_message="Serving HTTP belongs to services."

failures=0

# case <expect: refused|accepted> <file> <import specifier> [message]
case_() {
  local expect="$1" file="$2" specifier="$3" message="${4:-}"
  printf 'import "%s";\n' "$specifier" > "$file"
  planted+=("$file")
  local output status
  output="$(pnpm exec biome lint --max-diagnostics=50 "$file" 2>&1)"
  status=$?
  rm -f "$file"

  local restricted=no
  if grep -q "lint/style/noRestrictedImports" <<< "$output"; then
    restricted=yes
  fi

  local ok=no
  if [[ "$expect" == refused ]]; then
    if [[ $status -ne 0 && $restricted == yes ]] && grep -qF "$message" <<< "$output"; then
      ok=yes
    fi
  else
    if [[ $status -eq 0 && $restricted == no ]]; then
      ok=yes
    fi
  fi

  if [[ $ok == yes ]]; then
    printf 'OK    %-8s %-55s import "%s" (biome exit %s)\n' "$expect" "$file" "$specifier" "$status"
  else
    failures=$((failures + 1))
    printf 'FAIL  expected %-8s %-55s import "%s" (biome exit %s)\n' "$expect" "$file" "$specifier" "$status"
    printf '%s\n' "$output" | sed 's/^/      | /'
  fi
}

echo "== oidc-client-ts is refused outside adapters =="
case_ refused packages/use-cases/identity/oidc-plant.ts oidc-client-ts "$oidc_message"
case_ refused packages/use-cases/identity/oidc-plant.ts oidc-client-ts/dist/esm/oidc-client-ts.js "$oidc_message"
case_ refused apps/web/src/oidc-plant.ts oidc-client-ts "$oidc_message"
case_ refused packages/components/oidc-plant.ts oidc-client-ts "$oidc_message"
case_ refused packages/widgets/oidc-plant.ts oidc-client-ts "$oidc_message"
case_ refused packages/features/oidc-plant.ts oidc-client-ts "$oidc_message"

echo "== oidc-client-ts is accepted in adapters =="
case_ accepted packages/adapters/oidc/oidc-plant.ts oidc-client-ts
case_ accepted packages/adapters/oidc/oidc-plant.test.ts oidc-client-ts
case_ accepted packages/adapters/http/oidc-plant.contract.test.ts oidc-client-ts

echo "== the split overrides keep their other restrictions =="
case_ refused packages/adapters/oidc/react-plant.ts react "$ui_message"
case_ refused packages/use-cases/identity/react-plant.ts react "$ui_message"
case_ refused packages/adapters/oidc/hono-plant.ts hono "Serving HTTP and talking to Postgres belong to services."
case_ refused packages/use-cases/identity/hono-plant.ts hono "Serving HTTP and talking to Postgres belong to services."
case_ refused packages/adapters/http/hono-plant.contract.test.ts hono "$hono_message"
case_ refused packages/adapters/http/react-plant.contract.test.ts react "$ui_message"

leftover="$(git status --porcelain --untracked-files=all | grep -E -- '-plant(\.contract)?(\.test)?\.ts$' || true)"
if [[ -n "$leftover" ]]; then
  failures=$((failures + 1))
  echo "FAIL  planted files left behind:"
  echo "$leftover"
else
  echo "OK    no planted file is left behind"
fi

if [[ $failures -eq 0 ]]; then
  echo "all cases OK"
  exit 0
fi
echo "$failures case(s) FAILED"
exit 1
