#!/usr/bin/env bash
# For four import rules, breaks the rule once and shows who reports it:
# `pnpm check:deps` (dependency-cruiser) and `biome lint` on the same file.
#   1. matrix:      packages/components/probe.ts  imports a type from @nanite/use-cases
#   2. third-party: packages/widgets/probe.ts     imports @tiptap/core
#   3. type-only:   packages/widgets/probe.ts     value-imports from @nanite/use-cases
#   4. lib:         the real packages/lib/index.ts gains `import "@nanite/use-cases";`
# Each case prints the dependency-cruiser rules seen, then every Biome diagnostic
# category (lint/<group>/<rule>, or `plugin` for a GritQL plugin) and whether
# Biome named noRestrictedImports or the use-cases-type-only plugin's message.
# Every file it adds is removed, packages/lib/index.ts is restored and checked
# byte-identical with cmp, and `git status` must end as it began.
#
# Usage: four-rules.sh            Exit: 0 when every case was run and the tree restored.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2
before=$(git status --porcelain=v1 --untracked-files=all)
lib=packages/lib/index.ts
backup=$(mktemp)
cp -- "$lib" "$backup"
added=()
cleanup() {
  for f in "${added[@]}"; do rm -f -- "$f"; done
  cp -- "$backup" "$lib"
}
trap cleanup EXIT

run_case() { # name file
  local name=$1 file=$2 out code lint_out lint_code
  echo "=== $name: $file"
  sed 's/^/  | /' "$file"
  out=$(timeout 120 pnpm --silent check:deps 2>&1)
  code=$?
  echo "check:deps exit=$code"
  echo "$out" | grep -E '^\s*error ' | sed 's/^\s*/  /'
  echo "dependency-cruiser rules seen: $(echo "$out" | sed -nE 's/^\s*error ([a-z0-9-]+):.*/\1/p' | sort -u | tr '\n' ' ')"
  lint_out=$(timeout 120 npx biome lint "$file" 2>&1)
  lint_code=$?
  echo "biome lint exit=$lint_code"
  echo "biome categories seen: $(echo "$lint_out" | grep -oE '^\S+:[0-9]+:[0-9]+ (lint/[A-Za-z]+/[A-Za-z-]+|plugin)' | awk '{print $2}' | sort -u | tr '\n' ' ')"
  if [[ $lint_out == *noRestrictedImports* ]]; then echo "biome names noRestrictedImports: yes"; else echo "biome names noRestrictedImports: no"; fi
  if [[ $lint_out == *"Only \`import type\` from @nanite/use-cases here"* ]]; then echo "biome reports use-cases-type-only plugin: yes"; else echo "biome reports use-cases-type-only plugin: no"; fi
  echo
}

add() { # file content
  [[ -e $1 ]] && { echo "probe file already exists: $1" >&2; exit 2; }
  printf '%b\n' "$2" >"$1"
  added+=("$1")
}

add packages/components/probe.ts 'import type { Note } from "@nanite/use-cases";\nexport type N = Note;'
run_case "matrix (components-not-to-use-cases)" packages/components/probe.ts
rm -f packages/components/probe.ts

add packages/widgets/probe.ts 'import "@tiptap/core";'
run_case "third-party (tiptap-only-in-components)" packages/widgets/probe.ts
rm -f packages/widgets/probe.ts

add packages/widgets/probe.ts 'import { notesReducer } from "@nanite/use-cases";\nexport const r = notesReducer;'
run_case "type-only (use-cases-type-only)" packages/widgets/probe.ts
rm -f packages/widgets/probe.ts

printf 'import "@nanite/use-cases";\n' >>"$lib"
run_case "lib (lib-not-to-other-packages), real package" "$lib"

cleanup
trap - EXIT
if cmp -- "$backup" "$lib"; then echo "$lib restored: cmp byte-identical"; else echo "$lib NOT RESTORED" >&2; exit 3; fi
rm -f -- "$backup"
after=$(git status --porcelain=v1 --untracked-files=all)
if [[ $before == "$after" ]]; then echo "tree restored: git status unchanged"; else
  echo "TREE NOT RESTORED" >&2; diff <(echo "$before") <(echo "$after") >&2; exit 3; fi
