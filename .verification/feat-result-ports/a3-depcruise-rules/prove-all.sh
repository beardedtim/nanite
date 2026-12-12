#!/usr/bin/env bash
# Proves every rule in .dependency-cruiser.mjs bites: each probe adds an import
# that breaks one rule (probe.sh), and passes when `pnpm check:deps` names that
# rule. Probes with an empty expected rule are allowed imports: they pass when
# check:deps reports nothing at all.
#
# Usage: prove-all.sh [RULE-NAME]   (with a name, runs only that rule's probes)
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
cd "$(git rev-parse --show-toplevel)" || exit 2
only=${1:-}

# Lets a package resolve `react` to its @types package, as listing @types/react would.
types_react=$(ls -d node_modules/.pnpm/@types+react@*/node_modules/@types/react 2>/dev/null | head -1)
types_react=${types_react:+$PWD/$types_react}

# expected-rule | options for probe.sh (space-separated) or empty | file | content [| file | content]
probes=(
  # Import matrix
  'lib-not-to-other-packages||packages/lib/probe.ts|import "@nanite/use-cases";'
  'lib-not-to-other-packages||packages/lib/probe.ts|import "../use-cases/index";'
  'components-not-to-use-cases||packages/components/probe.ts|import type { Note } from "@nanite/use-cases";'
  'components-not-to-use-cases||packages/components/probe.ts|import "../use-cases/index";'
  'components-not-to-higher-layers||packages/components/probe.ts|import "@nanite/widgets";'
  'components-not-to-higher-layers||packages/components/probe.ts|import "../features/index";'
  'use-cases-not-to-other-layers||packages/use-cases/probe.ts|import "@nanite/components";'
  'use-cases-not-to-other-layers||packages/use-cases/probe.ts|import "../adapters/index";'
  'use-cases-type-only||packages/widgets/probe.ts|import { notesReducer } from "@nanite/use-cases";\nexport const r = notesReducer;'
  'use-cases-type-only||packages/widgets/probe.ts|export { notesReducer } from "@nanite/use-cases";'
  'use-cases-type-only||packages/widgets/probe.ts|export * from "@nanite/use-cases";'
  'use-cases-type-only||packages/widgets/probe.ts|import "@nanite/use-cases";'
  'use-cases-type-only||packages/widgets/probe.ts|export const load = () => import("@nanite/use-cases");'
  'use-cases-type-only||packages/widgets/probe.ts|export const load = () => import(`@nanite/use-cases`);'
  'use-cases-type-only||packages/features/probe.ts|import { notesReducer } from "@nanite/use-cases";\nexport const r = notesReducer;'
  'use-cases-type-only||packages/adapters/probe.ts|import { notesReducer } from "@nanite/use-cases";\nexport const r = notesReducer;'
  'adapters-not-to-ui-layers||packages/adapters/probe.ts|import "@nanite/components";'
  'adapters-not-to-ui-layers||packages/adapters/probe.ts|import "../widgets/index";'
  'widgets-not-to-higher-layers||packages/widgets/probe.ts|import "@nanite/features";'
  'widgets-not-to-higher-layers||packages/widgets/probe.ts|import "../adapters/index";'
  'widget-not-to-other-widget||packages/widgets/composer/probe.ts|import "../note-list/NoteList";'
  'features-not-to-adapters||packages/features/probe.ts|import "@nanite/adapters";'
  'features-not-to-adapters||packages/features/probe.ts|import "../adapters/index";'
  'feature-not-to-other-feature||packages/features/chat/probe.ts|import "../notes/Notes";'
  'not-to-apps||packages/features/probe.ts|import "@nanite/app-web";'
  'not-to-apps||packages/features/probe.ts|import "../../apps/web/src/App";'
  'app-not-to-other-app||apps/probe/src/probe.ts|import "@nanite/app-web";'
  'app-not-to-other-app||apps/probe/src/probe.ts|import "../../web/src/App";'
  'not-to-services||packages/use-cases/probe.ts|import "@nanite/service-api";'
  'not-to-services||packages/adapters/probe.ts|import "@nanite/service-api";'
  'not-to-services||apps/web/src/probe.ts|import "../../../services/api/index";'
  'service-standalone||services/api/src/probe.ts|import "@nanite/lib";'
  'service-standalone||services/api/src/probe.ts|import "../../../packages/use-cases/index";'
  'service-standalone||services/probe/src/probe.ts|import "../../api/index";'
  # Deep imports
  'no-deep-imports||packages/widgets/probe.ts|import type { NotesEvent } from "@nanite/use-cases/notes/events";'
  'no-deep-imports||packages/widgets/probe.ts|import type { NotesEvent } from "../use-cases/notes/events";'
  'no-deep-imports||apps/web/src/probe.ts|import "../../../packages/components/markdown/Markdown";'
  # Third-party packages by layer
  'ui-libraries-not-in-ui-free-layers||packages/lib/probe.ts|import "react";'
  'ui-libraries-not-in-ui-free-layers||packages/use-cases/probe.ts|import "react-dom";'
  'ui-libraries-not-in-ui-free-layers||packages/adapters/probe.ts|import "@chakra-ui/react";'
  'ui-libraries-not-in-ui-free-layers||packages/adapters/probe.ts|import "@emotion/react";'
  "ui-libraries-not-in-ui-free-layers|--link packages/use-cases/node_modules/@types/react $types_react|packages/use-cases/probe.ts|import type { ReactNode } from \"react\";\nexport type N = ReactNode;"
  "service-no-ui|--link services/api/node_modules/@types/react $types_react|services/api/src/probe.ts|import type { ReactNode } from \"react\";\nexport type N = ReactNode;"
  'service-no-ui||services/api/src/probe.ts|import "react";'
  'service-no-ui||services/api/src/probe.ts|import "wouter";'
  'service-no-ui||services/api/src/probe.ts|import "@tiptap/react";'
  'service-no-ui||services/api/src/probe.ts|import "remark-gfm";'
  'router-only-in-apps||packages/features/probe.ts|import "wouter";'
  'router-only-in-apps||packages/components/probe.ts|import "wouter";'
  'tiptap-only-in-components||apps/web/src/probe.ts|import "@tiptap/react";'
  'tiptap-only-in-components||packages/widgets/probe.ts|import "@tiptap/core";'
  'markdown-only-in-components||packages/widgets/probe.ts|import "react-markdown";'
  'markdown-only-in-components||apps/web/src/probe.ts|import "remark-gfm";'
  'oidc-only-in-adapters||apps/web/src/probe.ts|import "oidc-client-ts";'
  'hono-only-in-services||packages/adapters/http/test/probe.ts|import "hono";'
  'hono-only-in-services||apps/web/src/probe.ts|import "@hono/node-server";'
  'postgres-only-in-services||packages/adapters/probe.ts|import "postgres";'
  'postgres-only-in-services||apps/web/src/probe.ts|import "postgres";'
  'testcontainers-only-in-slow-tests||services/api/src/probe.ts|import "testcontainers";'
  'testcontainers-only-in-slow-tests||packages/adapters/probe.ts|import "@testcontainers/postgresql";'
  # Beyond ARCHITECTURE.md's rules
  'no-circular||packages/use-cases/probeA.ts|import "./probeB";|packages/use-cases/probeB.ts|import "./probeA";'
  'not-to-unresolvable||packages/use-cases/probe.ts|import "./does-not-exist";'
  # Allowed imports: check:deps must report nothing.
  '||packages/widgets/probe.ts|import type { Note } from "@nanite/use-cases";\nexport type { NotesEvent } from "@nanite/use-cases";'
  '--inline-type|--lint|packages/widgets/probe.ts|import { type Note } from "@nanite/use-cases";\nexport type N = Note;'
  '||packages/widgets/composer/probe.ts|import "./Composer";\nimport "@nanite/components";'
  '||packages/adapters/http/probe.contract.test.ts|import "postgres";\nimport "testcontainers";\nimport "@nanite/service-api";'
  '||packages/adapters/http/test/probe.ts|import "postgres";\nimport "@testcontainers/postgresql";\nimport "@nanite/service-api";'
  '||services/api/test/probe.ts|import "testcontainers";\nimport "hono";\nimport "postgres";'
  '||apps/web/src/probe.ts|import "wouter";\nimport { notesReducer } from "@nanite/use-cases";\nimport "@nanite/adapters";\nexport const r = notesReducer;'
)

pass=0 fail=0
for entry in "${probes[@]}"; do
  IFS='|' read -r -a f <<<"$entry"
  expect=${f[0]} flag=${f[1]}
  [[ -n $only && $expect != "$only" ]] && continue
  args=("${f[@]:2}")
  # shellcheck disable=SC2206 # options are space-separated words
  [[ -n $flag ]] && args=($flag "${args[@]}")
  echo "=== expect: ${expect:-(no rule)}"
  out=$(bash "$here/probe.sh" "${args[@]}")
  code=$?
  echo "$out"
  seen=$(echo "$out" | sed -n 's/^rules seen: //p')
  ok=0
  if ((code != 0)); then
    ok=0
  elif [[ $expect == "--inline-type" ]]; then
    # dependency-cruiser lets an all-inline `import { type X }` through; Biome's useImportType catches it.
    [[ $seen == "(none)" && $out == *"lint/style/useImportType"* ]] && ok=1
  elif [[ -z $expect ]]; then
    [[ $seen == "(none)" && $out == *"check:deps exit=0"* ]] && ok=1
  else
    # dependency-cruiser exits with its error count, so any non-zero exit fails the check.
    [[ " $seen " == *" $expect "* && $out != *"check:deps exit=0"* ]] && ok=1
  fi
  if ((ok)); then
    echo "PASS"
    pass=$((pass + 1))
  else
    echo "FAIL"
    fail=$((fail + 1))
  fi
  echo
done
echo "probes passed=$pass failed=$fail"
((fail == 0))
