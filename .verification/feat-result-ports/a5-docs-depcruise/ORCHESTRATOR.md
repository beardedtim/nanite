# Orchestrator acceptance: a5-docs-depcruise

Run by hand in the worktree, 2026-12-12 (`P` = a3's evidence folder).

| Step | Result | Seen |
| --- | --- | --- |
| 1 Biome not named for imports | PASS | no lines, exit 1 |
| 2 new text present | PASS | ARCHITECTURE.md:471, :484, :508; README.md:17, :18 |
| 3 scope | PASS | the no-adapter-throw bullet (:516); TESTING.md diff 0 lines; two hunks, @86 and @461 |
| 4 router rule fires by name | PASS | 2 PASS, `probes passed=2 failed=0` |
| 5 services may use oidc-client-ts | PASS | `rules seen: not-to-unresolvable` only; tree restored |
| 6 two type-only forms | PASS | both `check:deps exit=0`; `check:lint exit=1` with `useImportType`, then `useExportType` |
| 7 package dependencies | PASS | `@nanite/lib` in widgets: deps `not-to-unresolvable` and lint `noUndeclaredDependencies`; `prettier` in lib: deps exit 0, lint `noUndeclaredDependencies`; `../lib/index` in widgets: both exit 0 (the documented gap) |
| 8 all probes | PASS | `probes passed=69 failed=0` |
| 9 `pnpm code-check` | PASS | exit 0, counts unchanged |

Diff read in full: ARCHITECTURE.md (Repository layout's Why line and Enforcement) and README.md.

Break test: put back the base ARCHITECTURE.md and README.md; step 1's grep found 4 and 2 lines.
Restored, `cmp` identical.

Review: round 1 CHANGES REQUESTED (an allowlist claim nothing enforced; only one of two type-only
forms named; three nits); round 2 APPROVE. The relative-path gap is in the plan's follow-ups.
