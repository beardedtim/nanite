#!/usr/bin/env bash
# Probes for .biome/no-adapter-throw.grit. Run from the repo root:
#   bash .verification/feat-result-ports/b7-adapter-throw-lint/prove-plugin.sh
# Each probe edits one file, runs `pnpm check:lint`, prints the exit code and
# the plugin diagnostics, then restores the file and checks it byte for byte.
set -u
backup_dir=$(mktemp -d)

lint() {
  timeout 300 pnpm check:lint >"$backup_dir/out.log" 2>&1
  echo "check:lint exit=$?"
  # Every diagnostic, so a failure for another reason is visible as such.
  grep -E ' ━━━|^  [×!i] |Found [0-9]+ (error|warning)|Biome reported' "$backup_dir/out.log" || echo "(no diagnostics)"
  echo "no-adapter-throw diagnostics: $(grep -c "no-adapter-throw: <why" "$backup_dir/out.log")"
}

probe() { # name, file, python snippet that edits the file at path p
  local name=$1 file=$2 snippet=$3 created=0
  echo "=== $name ($file)"
  if [ -e "$file" ]; then cp "$file" "$backup_dir/backup"; else created=1; fi
  P="$file" python3 -c "import os; p=os.environ['P']; $snippet"
  lint
  if [ "$created" = 1 ]; then rm "$file"; [ ! -e "$file" ] && echo "restored: removed"
  else cp "$backup_dir/backup" "$file"; cmp "$file" "$backup_dir/backup" && echo "restored: byte-identical"; fi
  echo
}

append_throw='open(p,"a").write("\nexport function probe(): never {\n  throw new Error(\"probe\");\n}\n")'
# A test file may not export, so excluded files get a top-level throw instead.
top_level_throw='open(p,"a").write("\nif (Math.random() > 2) {\n  throw new Error(\"probe\");\n}\n")'

probe "1. unmarked throw in an adapter fails" \
  packages/adapters/system/clock.ts "$append_throw"

probe "2. a biome-ignore suppresses it" \
  packages/adapters/system/clock.ts \
  'open(p,"a").write("\nexport function probe(): never {\n  // biome-ignore lint/plugin/no-adapter-throw: probe\n  throw new Error(\"probe\");\n}\n")'

probe "3. removing a D5 biome-ignore fails" \
  packages/adapters/storage/localStorageNotesRepository.ts \
  's=open(p).read(); import re; s2=re.sub(r"\n *// biome-ignore lint/plugin/no-adapter-throw:[^\n]*","",s,count=1); assert s2!=s; open(p,"w").write(s2)'

probe "4. no diagnostic in an excluded *.test.ts" \
  packages/adapters/system/clock.test.ts "$top_level_throw"

probe "5. no diagnostic in an excluded *.contract.test.ts" \
  packages/adapters/http/httpNotesRepository.contract.test.ts "$top_level_throw"

probe "6. no diagnostic in excluded packages/adapters/http/test/**" \
  packages/adapters/http/test/globalSetup.ts "$top_level_throw"

probe "7. no diagnostic in excluded shared/notesRepositorySuite.ts" \
  packages/adapters/shared/notesRepositorySuite.ts "$top_level_throw"

probe "8. the plugin does not fire outside adapters" \
  packages/use-cases/index.ts "$top_level_throw"

probe "9. root plugins still run in adapters (override adds, not replaces)" \
  packages/adapters/system/clock.ts \
  'open(p,"a").write("\nimport { vi } from \"vitest\";\nexport const probeSpy = vi.spyOn(console, \"log\");\n")'

probe "10. no diagnostic in an excluded *.test.tsx (new file)" \
  packages/adapters/system/probe.test.tsx "$top_level_throw"

probe "11. no diagnostic in excluded oidc/testManager.ts (test support)" \
  packages/adapters/oidc/testManager.ts "$top_level_throw"

probe "12. a sibling of testManager.ts is still linted (oidc/oidcIdentity.ts)" \
  packages/adapters/oidc/oidcIdentity.ts "$append_throw"

# Gaps, for the hand-off: what the plugin cannot see or is silenced by.
probe "13. gap: Promise.reject in an adapter is not flagged" \
  packages/adapters/system/clock.ts \
  'open(p,"a").write("\nexport function probe(): Promise<never> {\n  return Promise.reject(new Error(\"probe\"));\n}\n")'

probe "14. gap: a file-wide biome-ignore-all silences it" \
  packages/adapters/system/clock.ts \
  's=open(p).read(); open(p,"w").write("// biome-ignore-all lint/plugin/no-adapter-throw: probe\n"+s+"\nexport function probe(): never {\n  throw new Error(\"probe\");\n}\n")'

probe "15. gap: a plugin-wide biome-ignore lint/plugin silences it" \
  packages/adapters/system/clock.ts \
  'open(p,"a").write("\nexport function probe(): never {\n  // biome-ignore lint/plugin: probe\n  throw new Error(\"probe\");\n}\n")'

rm -rf "$backup_dir"
