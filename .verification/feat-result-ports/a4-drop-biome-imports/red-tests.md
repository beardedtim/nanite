# Red tests: a4-drop-biome-imports

This node adds and changes no tests. It removes Biome's import rules, so the checks that have to
go red are dependency-cruiser's rules, on code that breaks them, with Biome no longer reporting it.

| Behaviour | Deliberate break | Went red | Restore check |
| --- | --- | --- | --- |
| Matrix rule held by dependency-cruiser alone | `packages/components/probe.ts`: `import type { Note } from "@nanite/use-cases"` | `check:deps exit=2`, `error components-not-to-use-cases: packages/components/probe.ts → @nanite/use-cases`. Biome: only `noUndeclaredDependencies` (before: also `noRestrictedImports`) | probe removed, `git status` unchanged (`four-rules-after.log`) |
| Third-party rule held by dependency-cruiser alone | `packages/widgets/probe.ts`: `import "@tiptap/core"` | `error tiptap-only-in-components: packages/widgets/probe.ts → @tiptap/core`. Biome: no `noRestrictedImports` (before: it had it) | same |
| Type-only rule held by dependency-cruiser alone | `packages/widgets/probe.ts`: `import { notesReducer } from "@nanite/use-cases"` | `check:deps exit=1`, `error use-cases-type-only: packages/widgets/probe.ts → packages/use-cases/index.ts`. `biome lint exit=0` (before: `plugin` diagnostic, exit 1) | same |
| lib rule on the real package (Step 1.6) | `packages/lib/index.ts`: appended `import "@nanite/use-cases";` | `error lib-not-to-other-packages: packages/lib/index.ts → @nanite/use-cases` | `cmp` against a backup: byte-identical; `git status` unchanged |
| All 26 rules + allowed imports | `prove-all.sh`, 69 probes | `probes passed=69 failed=0` (`prove-all.log`) | each probe: `tree restored` (69 of 69) |
| Inline `import { type X }` still fails lint | `packages/widgets/probe.ts`: `import { type Note } from "@nanite/use-cases"` | `lint/style/useImportType`, `check:lint exit=1` (`inline-type-check-lint.log`) | probe removed, `git status` shows only this node's changes |
