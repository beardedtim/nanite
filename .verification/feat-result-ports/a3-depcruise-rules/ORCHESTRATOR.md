# Orchestrator acceptance: a3-depcruise-rules

Run by hand in the worktree, 2026-12-12.

| Step | Result | Seen |
| --- | --- | --- |
| 1 `pnpm check:deps` | PASS | `✔ no dependency violations found (224 modules, 701 dependencies cruised)` |
| 2 components-not-to-use-cases | PASS | 2 PASS; bare form also `not-to-unresolvable` |
| 3 widget-not-to-other-widget (relative) | PASS | 1 PASS |
| 4 no-deep-imports | PASS | 3 PASS |
| 5 postgres-only-in-services | PASS | 2 PASS (resolved alone; bare plus `not-to-unresolvable`) |
| 6 use-cases-type-only | PASS | 8 PASS |
| 7 inline `import { type X }` | PASS | check:deps exit 0; Biome `lint/style/useImportType`, exit 1 |
| 7a `@types/react` link | PASS | 5 PASS; last one `tree restored: ... link gone`; `packages/use-cases/node_modules` = typescript vite vitest zod |
| 8 all probes | PASS | `probes passed=69 failed=0`, 69 `tree restored`, no FAIL |
| 9 old exclude | PASS | committed config: `error postgres-only-in-services … postgres@4.3.0`, exit 1; a2's: `✔ … (199 modules)`, exit 0; tree restored |
| 10 git status | PASS | same as at setup |

Diff read in full: only `.dependency-cruiser.mjs` changed outside the evidence folder.

Break test: set `widget-not-to-other-widget`'s `pathNot` to `^packages/widgets/` (exempting every
widget); its probe printed `rules seen: (none)`, FAIL, `probes passed=0 failed=1`. Restored, `cmp`
identical.

`pnpm code-check`: first run exit 1, from apps/web browser test files failing to import
("Failed to fetch dynamically imported module") while other worktrees ran tests at the same time;
this node changes no code those tests load. The rerun was exit 0, with all counts at baseline.

Review: round 1 CHANGES REQUESTED (`@types/` resolution slipped past the UI rules; a wording
nit); round 2 APPROVE.
