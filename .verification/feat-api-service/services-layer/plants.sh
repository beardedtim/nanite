#!/usr/bin/env bash
# Plants one import per Biome override, lints them for noRestrictedImports, removes them.
set -u
E=.verification/feat-api-service/services-layer
plant() { mkdir -p "$(dirname "$1")"; printf '%s\nexport const planted = x;\n' "$2" > "$1"; FILES+=("$1"); }
FILES=()
plant services/api/src/planted.ts 'import { cn as x } from "@nanite/lib";'
plant services/api/src/planted2.ts 'import { GenericContainer as x } from "testcontainers";'
plant services/api/test/planted3.ts 'import { GenericContainer as x } from "testcontainers";'
plant services/api/test/planted4.ts 'import x from "react";'
plant packages/adapters/storage/planted5.ts 'import x from "postgres";'
plant packages/adapters/http/planted6.contract.test.ts 'import x from "postgres";'
plant packages/adapters/http/test/planted7.ts 'import { createApi as x } from "@nanite/service-api";'
plant packages/adapters/http/planted8.contract.test.ts 'import { Hono as x } from "hono";'
plant apps/web/src/planted9.ts 'import { createApi as x } from "@nanite/service-api";'
plant packages/components/planted10.ts 'import { Hono as x } from "hono";'
{ echo "\$ npx biome lint --only=style/noRestrictedImports ${FILES[*]}"; timeout 120 npx biome lint --only=style/noRestrictedImports "${FILES[@]}" 2>&1; echo "exit=$?"; } > "$E/lint-plants.log"
rm -f "${FILES[@]}"
# Remove only the folders this script made, and only while empty.
rmdir packages/adapters/http/test packages/adapters/http 2>/dev/null || true
