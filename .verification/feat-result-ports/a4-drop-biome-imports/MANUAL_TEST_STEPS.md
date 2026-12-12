# Manual test steps: Biome drops its import rules; dependency-cruiser owns them (node a4-drop-biome-imports)

## Setup

```sh
cd /home/mothew/Projects/nanite/.worktrees/a4-drop-biome-imports   # or the repo root once merged
pnpm install --frozen-lockfile   # already done if node_modules exists
E=.verification/feat-result-ports/a4-drop-biome-imports
git status --short               # note it; every step must leave it the same
```

The scripts make temporary files only. Each one removes them, and the last line it prints confirms
that `git status` is unchanged.

## Steps

1. `ls .biome; grep -c 'noRestrictedImports\|use-cases-type-only' biome.jsonc`
   **Expect:** `no-infos.mjs  no-module-mocks.grit  no-test-ids.grit` (no `use-cases-type-only.grit`),
   then `0`.

2. `pnpm check:lint; echo "exit=$?"`
   **Expect:** `Checked 254 files … No fixes applied.` (255 before this node: the deleted `.grit` file was one), no diagnostics, `exit=0`.

3. `pnpm check:deps; echo "exit=$?"`
   **Expect:** `✔ no dependency violations found (228 modules, 707 dependencies cruised)`, `exit=0`.

4. Four rules, dependency-cruiser alone: `bash $E/four-rules.sh; echo "exit=$?"`
   **Expect:** four `===` cases. In each case, `dependency-cruiser rules seen:` includes the named rule
   (`not-to-unresolvable` may also appear) and `check:deps exit=` is not 0. In every case,
   `biome names noRestrictedImports: no` and `biome reports use-cases-type-only plugin: no`:
   - matrix: `components-not-to-use-cases` (biome only shows `noUndeclaredDependencies`);
   - third-party: `tiptap-only-in-components` (same);
   - type-only: `use-cases-type-only`, and `biome lint exit=0` with no categories;
   - lib, on the real `packages/lib/index.ts`: `lib-not-to-other-packages` (Plan Step 1.6, G3).

   The output ends with `packages/lib/index.ts restored: cmp byte-identical`,
   `tree restored: git status unchanged`, `exit=0`. Compare with `$E/four-rules-before.log`, the
   same script run before the change: there, the matrix and third-party cases show
   `lint/style/noRestrictedImports` and `names noRestrictedImports: yes`, and the type-only case shows
   `plugin` and `use-cases-type-only plugin: yes`. Biome never had a lib rule, so the lib case is
   the same in both logs.

5. Every dependency-cruiser rule still fails by name:
   `bash $E/prove-all.sh > /tmp/prove-all.log 2>&1; echo "exit=$?"; tail -1 /tmp/prove-all.log`
   **Expect:** `exit=0`, then `probes passed=69 failed=0` (takes a few minutes). Saved run:
   `$E/prove-all.log`.

6. Biome's `useImportType` still catches an all-inline `import { type X }`:
   `printf 'import { type Note } from "@nanite/use-cases";\nexport type N = Note;\n' > packages/widgets/probe.ts; pnpm check:lint; echo "exit=$?"; rm packages/widgets/probe.ts`
   **Expect:** `packages/widgets/probe.ts:1:8 lint/style/useImportType`, `Found 1 warning.`,
   `Some warnings were emitted`, and `exit=1`. Saved run: `$E/inline-type-check-lint.log`.

7. `pnpm code-check; echo "exit=$?"`
   **Expect:** `exit=0`, no warnings. Saved run: `$E/code-check.log`.

## Not covered

- Editor feedback: an import that breaks a rule no longer shows in the editor, only in
  `pnpm check:deps` (plan Risks, E1). This is intended.
- The docs still name Biome as the import checker (`.docs/ARCHITECTURE.md` Enforcement,
  `README.md`). Node a5 updates them.
