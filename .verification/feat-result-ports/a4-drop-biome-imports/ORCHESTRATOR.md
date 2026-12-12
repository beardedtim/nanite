# Orchestrator acceptance: a4-drop-biome-imports

Run by hand in the worktree, 2026-12-12.

| Step | Result | Seen |
| --- | --- | --- |
| 1 plugin and rule gone | PASS | `.biome`: no-infos.mjs, no-module-mocks.grit, no-test-ids.grit; count `0` |
| 2 `check:lint` | PASS | `Checked 254 files … No fixes applied.` |
| 3 `check:deps` | PASS | `228 modules, 707 dependencies cruised`, no violations |
| 4 four rules (`four-rules.sh`) | PASS | each names its rule in dependency-cruiser; Biome names neither noRestrictedImports nor the plugin; lib on the real `packages/lib/index.ts`, restored byte-identical; tree restored |
| 5 all probes | PASS | `probes passed=69 failed=0` |
| 6 inline `import { type X }` | PASS | `lint/style/useImportType`, `Found 1 warning.`, exit 1 |
| 7 `pnpm code-check` | PASS | exit 0, counts at baseline |

Diff read in full: `.biome/use-cases-type-only.grit` deleted, `biome.jsonc` overrides.

Break test: restored the merge-base `biome.jsonc` and `.grit` file and re-ran `four-rules.sh`:
matrix and third-party showed `names noRestrictedImports: yes`, type-only showed `plugin: yes`, so
the script tells the two states apart. Restored, `cmp` identical, `git status` as before.

Review: round 1 APPROVE. Its nit on the unsaved override comparison is answered by the reviewer's
own probe in REVIEW-1.md (every non-import diagnostic identical before and after on 19 probe
files). The README note goes to a5 in its brief.
