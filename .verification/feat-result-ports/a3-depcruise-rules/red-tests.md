# Red tests: a3-depcruise-rules

The "tests" in this node are the dependency-cruiser rules. Each was made to fail once by a probe
import that breaks it, and passed by name. The probe is the deliberate bug: a new temporary file
(never an edit to a tracked file), removed afterwards, with `git status --porcelain=v1
--untracked-files=all` compared before and after (`probe.sh`). Every probe in `prove-all.log` ends
with `tree restored: git status unchanged, probe files gone`; `git diff --stat` after the run shows
only `.dependency-cruiser.mjs`.

Full output: `prove-all.log` (69 probes, `probes passed=69 failed=0`, `exit=0`). Rerun one rule
with `bash prove-all.sh <rule-name>`.

## Rules proved (26)

Where a rule has a bare and a relative probe, both forms (unresolved name and resolved path) were
shown to fire. A bare probe that doesn't resolve also fires `not-to-unresolvable`; the named rule
was always there too.

| Rule | Probe(s): file ← import | Excerpt from `prove-all.log` |
| --- | --- | --- |
| `lib-not-to-other-packages` | `packages/lib/probe.ts` ← `@nanite/use-cases`; ← `../use-cases/index` | `error lib-not-to-other-packages: packages/lib/probe.ts → packages/use-cases/index.ts` |
| `components-not-to-use-cases` | `packages/components/probe.ts` ← `import type … "@nanite/use-cases"`; ← `../use-cases/index` | `error components-not-to-use-cases: packages/components/probe.ts → @nanite/use-cases` |
| `components-not-to-higher-layers` | components ← `@nanite/widgets`; ← `../features/index` | `error components-not-to-higher-layers: packages/components/probe.ts → packages/features/index.ts` |
| `use-cases-not-to-other-layers` | use-cases ← `@nanite/components`; ← `../adapters/index` | `error use-cases-not-to-other-layers: packages/use-cases/probe.ts → packages/adapters/index.ts` |
| `use-cases-type-only` | widgets: value import, `export { … } from`, `export * from`, side-effect import, `import("…")`, ``import(`…`)``; features and adapters: value import | `error use-cases-type-only: packages/widgets/probe.ts → packages/use-cases/index.ts` (8 of 8) |
| `adapters-not-to-ui-layers` | adapters ← `@nanite/components`; ← `../widgets/index` | `error adapters-not-to-ui-layers: packages/adapters/probe.ts → packages/widgets/index.ts` |
| `widgets-not-to-higher-layers` | widgets ← `@nanite/features`; ← `../adapters/index` | `error widgets-not-to-higher-layers: packages/widgets/probe.ts → packages/adapters/index.ts` |
| `widget-not-to-other-widget` | `packages/widgets/composer/probe.ts` ← `../note-list/NoteList` | `error widget-not-to-other-widget: packages/widgets/composer/probe.ts → packages/widgets/note-list/NoteList.tsx` |
| `features-not-to-adapters` | features ← `@nanite/adapters`; ← `../adapters/index` | `error features-not-to-adapters: packages/features/probe.ts → packages/adapters/index.ts` |
| `feature-not-to-other-feature` | `packages/features/chat/probe.ts` ← `../notes/Notes` | `error feature-not-to-other-feature: packages/features/chat/probe.ts → packages/features/notes/Notes.tsx` |
| `not-to-apps` | features ← `@nanite/app-web`; ← `../../apps/web/src/App` | `error not-to-apps: packages/features/probe.ts → apps/web/src/App.tsx` |
| `app-not-to-other-app` | `apps/probe/src/probe.ts` ← `@nanite/app-web`; ← `../../web/src/App` | `error app-not-to-other-app: apps/probe/src/probe.ts → apps/web/src/App.tsx` |
| `not-to-services` | use-cases ← `@nanite/service-api`; non-contract adapters ← `@nanite/service-api` (resolves); app ← `../../../services/api/index` | `error not-to-services: packages/adapters/probe.ts → services/api/index.ts` |
| `service-standalone` | `services/api/src/probe.ts` ← `@nanite/lib`; ← `../../../packages/use-cases/index`; `services/probe/src/probe.ts` ← `../../api/index` | `error service-standalone: services/probe/src/probe.ts → services/api/index.ts` |
| `no-deep-imports` | widgets ← `@nanite/use-cases/notes/events`; ← `../use-cases/notes/events`; app ← `packages/components/markdown/Markdown` | `error no-deep-imports: packages/widgets/probe.ts → packages/use-cases/notes/events.ts` |
| `ui-libraries-not-in-ui-free-layers` | lib ← `react`; use-cases ← `react-dom`; adapters ← `@chakra-ui/react`, `@emotion/react`; use-cases ← `import type { ReactNode } from "react"` with a temporary `@types/react` symlink, so it resolves to `@types/react` | `error ui-libraries-not-in-ui-free-layers: packages/lib/probe.ts → react` |
| `service-no-ui` | services/api ← `react`, `wouter`, `@tiptap/react`, `remark-gfm`; ← `import type { ReactNode } from "react"` resolving to `@types/react` (temporary symlink) | `error service-no-ui: services/api/src/probe.ts → wouter` |
| `router-only-in-apps` | features, components ← `wouter` | `error router-only-in-apps: packages/features/probe.ts → wouter` |
| `tiptap-only-in-components` | app ← `@tiptap/react`; widgets ← `@tiptap/core` | `error tiptap-only-in-components: apps/web/src/probe.ts → @tiptap/react` |
| `markdown-only-in-components` | widgets ← `react-markdown`; app ← `remark-gfm` | `error markdown-only-in-components: packages/widgets/probe.ts → react-markdown` |
| `oidc-only-in-adapters` | app ← `oidc-client-ts` | `error oidc-only-in-adapters: apps/web/src/probe.ts → oidc-client-ts` |
| `hono-only-in-services` | `packages/adapters/http/test/probe.ts` (a contract test) ← `hono`; app ← `@hono/node-server` | `error hono-only-in-services: packages/adapters/http/test/probe.ts → hono` |
| `postgres-only-in-services` | non-contract adapters ← `postgres` (resolves); app ← `postgres` | `error postgres-only-in-services: packages/adapters/probe.ts → node_modules/.pnpm/postgres@4.3.0/node_modules/postgres/types/index.d.ts` |
| `testcontainers-only-in-slow-tests` | `services/api/src/probe.ts` ← `testcontainers` (resolves); non-contract adapters ← `@testcontainers/postgresql` (resolves) | `error testcontainers-only-in-slow-tests: services/api/src/probe.ts → node_modules/.pnpm/testcontainers@…` |
| `no-circular` | `packages/use-cases/probeA.ts` ↔ `probeB.ts` | `error no-circular: packages/use-cases/probeA.ts →` (probe.sh prints only the first line of the cycle) |
| `not-to-unresolvable` | use-cases ← `./does-not-exist` | `error not-to-unresolvable: packages/use-cases/probe.ts → ./does-not-exist` |

Allowed imports (must report nothing), all `rules seen: (none)`, `check:deps exit=0`:

- widgets: `import type` and `export type … from "@nanite/use-cases"`;
- a widget importing its own file and `@nanite/components`;
- `packages/adapters/http/probe.contract.test.ts` and `packages/adapters/http/test/probe.ts`:
  `postgres`, Testcontainers, `@nanite/service-api`;
- `services/api/test/probe.ts`: `testcontainers`, `hono`, `postgres`;
- `apps/web/src/probe.ts`: `wouter`, a use-case value, `@nanite/adapters`.

Inline type: widgets `import { type Note } from "@nanite/use-cases"` gives `check:deps exit=0`,
`rules seen: (none)`, and `biome lint exit=1` with `lint/style/useImportType`.

## The `exclude` option

- **Bug:** a2's `exclude: "(^|/)(node_modules|dist|\\.verification)/"`, put back through
  `old-exclude.dependency-cruiser.mjs` (the committed config with only `exclude` swapped).
- **Went red:** `old-exclude-probe.sh` adds `import "postgres"` to `packages/adapters/probe.ts`.
  Committed config: `error postgres-only-in-services: … → node_modules/.pnpm/postgres@4.3.0/…`,
  `exit=1`. With a2's exclude: `✔ no dependency violations found (199 modules, 475 dependencies
  cruised)`, `exit=0` (`old-exclude-probe.log`). Same before any rule existed:
  `a2-exclude-hides-third-party.log`.
- **Restore:** the probe file is removed; `tree restored`. The old-exclude config lives only in the
  evidence folder.

## `thirdParty()` and `@types/<name>` (review 1)

- **Bug:** the helper without its `@types/` forms (`(^|/node_modules/|/node_modules/\\.pnpm/[^/]+/node_modules/)`),
  put back in `.dependency-cruiser.mjs` from a backup.
- **Went red:** `prove-all.sh ui-libraries-not-in-ui-free-layers`: the `@types/react` probe
  printed `rules seen: (none)`, `FAIL`, `probes passed=4 failed=1` (`types-red.log`).
- **Restore:** copied the backup back; `cmp: byte-identical` (`types-red.log`). With the fix, the
  same probe fires `ui-libraries-not-in-ui-free-layers` on
  `node_modules/.pnpm/@types+react@19.3.3/node_modules/@types/react/index.d.ts` (`prove-all.log`).

## Helpers

`check-helpers.mjs` runs `workspace()`, `thirdParty()` and `aService` (copied from the config)
against every non-relative, non-core import's `resolved` value in today's JSON output:
`every import matched its helper`, `exit=0` (`check-helpers.log`). `third-party-negatives.mjs` →
`third-party-negatives.log` shows `thirdParty("react")` matches `@types/react` (resolved and bare)
and doesn't match `@types/react-dom` (resolved or bare), `react-dom` or `react-markdown` paths, `postgres` doesn't
match `@testcontainers/postgresql`, and `hono` doesn't match `honorific`. The bare (unresolved) form
of every helper is covered by the bare probes above.
