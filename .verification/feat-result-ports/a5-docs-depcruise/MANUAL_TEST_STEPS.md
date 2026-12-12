# Manual test steps: the docs name dependency-cruiser as the import checker (node a5-docs-depcruise)

## Setup

```sh
cd /home/mothew/Projects/nanite/.worktrees/a5-docs-depcruise   # or the repo root once merged
pnpm install --frozen-lockfile   # already done if node_modules exists
P=.verification/feat-result-ports/a3-depcruise-rules   # a3's probe scripts
E=.verification/feat-result-ports/a5-docs-depcruise    # this node's evidence
git status --short               # note it; every step must leave it the same
```

The probe scripts write one temporary file, delete it, and end with
`tree restored: git status unchanged`.

## Steps

1. Biome is no longer named for import rules:
   `git grep -nE "noRestrictedImports|use-cases-type-only|Biome lint enforces|fails .pnpm check:lint" -- '*.md' ':!.verification' ':!.scratch'; echo "exit=$?"`
   **Expect:** no lines, `exit=1` (git grep found nothing).

2. The new text is present:
   `git grep -nE "dependency-cruiser enforces the imports between layers|fails .pnpm check:deps.|^- \*\*dependency-cruiser\*\* \(.\.dependency-cruiser\.mjs.|Biome .useImportType. and .useExportType.\*\* catch|Import the package by name" -- README.md .docs/ARCHITECTURE.md`
   **Expect:** five lines: in `.docs/ARCHITECTURE.md`, the `- **dependency-cruiser** (…` bullet,
   the deep-imports line ending `Import the package by name (\`@nanite/x\`).`, and the
   `- **Biome \`useImportType\` and \`useExportType\`** catch …` bullet; then `README.md:17` and
   `README.md:18`.

3. Scope: the `no-adapter-throw.grit` bullet stays, TESTING.md is untouched, and the ARCHITECTURE
   diff touches only "Repository layout"'s Why line and Enforcement (`63d239c` is this node's base):
   `git grep -n "no-adapter-throw.grit" .docs/ARCHITECTURE.md; git diff 63d239c -- .docs/TESTING.md | wc -l; git diff 63d239c -- .docs/ARCHITECTURE.md | grep '^@@'`
   **Expect:** one line for the `.biome/no-adapter-throw.grit` bullet; then `0`; then two hunk
   headers, one at line 86 (the "Why: package boundaries …" line) and one at line 461
   (`## Enforcement`). "Ports and failures" is not in the diff.

4. A documented rule fires by name. The doc says "Only apps may import the router (`wouter`)":
   `bash $P/prove-all.sh router-only-in-apps; echo "exit=$?"`
   **Expect:** two `=== expect: router-only-in-apps` cases, each with
   `error router-only-in-apps: packages/… → wouter`, `rules seen:` containing `router-only-in-apps`,
   `PASS`; then `probes passed=2 failed=0`, `exit=0`.

5. Services may use `oidc-client-ts` (the doc: "`oidc-only-in-adapters` checks apps and packages
   only"): `bash $P/probe.sh services/api/src/probe.ts 'import "oidc-client-ts";'`
   **Expect:** `rules seen: not-to-unresolvable` only, no `oidc-only-in-adapters` (`services/api`
   doesn't list the package, so it doesn't resolve).

6. The two type-only forms dependency-cruiser lets through fail `check:lint`, by the rules the doc
   names:
   `bash $E/lint-and-deps-probe.sh packages/widgets/probe.ts 'import { type Note } from "@nanite/use-cases";\nexport type N = Note;'; bash $E/lint-and-deps-probe.sh packages/widgets/probe.ts 'export { type Note } from "@nanite/use-cases";'`
   **Expect:** both print `check:deps exit=0` with no dependency-cruiser rules, and
   `check:lint exit=1`. The first names `lint/style/useImportType`, the second
   `lint/style/useExportType`.

7. "Package dependencies": who catches an unlisted import, and the gap the doc names. Run each:
   - `bash $E/lint-and-deps-probe.sh packages/widgets/probe.ts 'import { ok } from "@nanite/lib";\nexport const r = ok;'`
     **Expect:** `check:deps exit=1` with `not-to-unresolvable`; `check:lint exit=1` with
     `lint/correctness/noUndeclaredDependencies` (widgets doesn't list `@nanite/lib`).
   - `bash $E/lint-and-deps-probe.sh packages/lib/probe.ts 'import "prettier";'`
     **Expect:** `check:deps exit=0` (a root devDependency resolves from every package);
     `check:lint exit=1` with `lint/correctness/noUndeclaredDependencies` only.
   - `bash $E/lint-and-deps-probe.sh packages/widgets/probe.ts 'import { ok } from "../lib/index";\nexport const r = ok;'`
     **Expect:** `check:deps exit=0` and `check:lint exit=0`, no rules: the gap the doc names (a
     relative path into another package's `index.ts` passes both). `check:types` passes it too
     (`$E/gap-check-types.log`; only the `.ts`-suffixed form fails there, with TS5097).

8. Every rule the Enforcement bullet lists still bites: `bash $P/prove-all.sh; echo "exit=$?"`
   (runs `pnpm check:deps` once per probe, so it takes a few minutes)
   **Expect:** last lines `probes passed=69 failed=0`, `exit=0` (saved run: `$E/prove-all.log`).

9. `pnpm code-check; echo "exit=$?"`
   **Expect:** `✔ no dependency violations found (… modules, … dependencies cruised)`, every test
   suite passes, `exit=0`, no warnings.

## Not covered

- How the Markdown renders on GitHub.
- `.docs/CODING_WORKFLOW.md`, `.docs/ARCH_DIAGRAMS.md` and `.docs/TESTING.md` are unchanged on
  purpose (see `SUMMARY.md`).
- `pnpm test` on the step 7 gap probe.
