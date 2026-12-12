# Summary: a5-docs-depcruise (Plan Step A5)

Round 2, after `REVIEW-1.md`.

## Files changed

- `.docs/ARCHITECTURE.md`:
  - Enforcement:
    - The `noRestrictedImports` bullets, the sentence about Biome overrides replacing options, and
      the `.biome/use-cases-type-only.grit` bullet are gone.
    - "Package dependencies" now says who checks the `package.json` allowlist. Biome's
      `noUndeclaredDependencies` catches an unlisted import by package name, and
      dependency-cruiser's `not-to-unresolvable` also catches it when pnpm hasn't installed the
      package for the importer. It names the two gaps: root devDependencies resolve everywhere, so
      only Biome catches them; a relative path into another package's `index.ts` passes both.
    - New dependency-cruiser bullet: `.dependency-cruiser.mjs`, `pnpm check:deps` inside
      `code-check`, fails a rule by name, doesn't run in the editor, then what it covers.
    - The deep-imports line says "Import the package by name (`@nanite/x`)".
    - The `not-to-unresolvable` line says what it catches and points to "Package dependencies" for
      what it doesn't.
    - New bullet: Biome `useImportType` and `useExportType` catch the two type-only forms
      dependency-cruiser lets through, `import { type X }` and `export { type X } from`.
    - New bullet: Biome `noNodejsModules`, `noProcessGlobal` and `noProcessEnv` (facts the old
      bullets carried).
    - Kept: the `.biome/no-adapter-throw.grit` bullet. "Ports and failures" is not touched.
  - "Repository layout", the Why line (was line 89): "make an import of an unlisted workspace
    package fail to resolve, not only fail lint". The old "make illegal imports fail when they
    resolve" was false for root devDependencies and relative paths.
- `README.md:17-18`: dependency-cruiser enforces the imports between layers; a crossing fails
  `pnpm check:deps`.

## Claims and evidence

`manual-steps-run.log` holds steps 1–7 of `MANUAL_TEST_STEPS.md`, all as expected.

| Claim | Evidence |
| --- | --- |
| No doc names Biome / `noRestrictedImports` / the type-only plugin for import rules | `manual-steps-run.log` step 1 |
| The new text is in README and ARCHITECTURE | step 2 |
| TESTING.md unchanged; the ARCHITECTURE diff has two hunks (line 86 and Enforcement); the no-adapter-throw bullet stays | step 3 |
| A documented rule (`router-only-in-apps`) fires by name | step 4 |
| `oidc-only-in-adapters` doesn't hit services | step 5, `oidc-in-service-probe.log` |
| `import { type X }` and `export { type X } from` pass check:deps and fail check:lint, by `useImportType` and `useExportType` | step 6, `inline-type-check-lint.log` |
| Unlisted `@nanite/lib` in widgets: `not-to-unresolvable` and `noUndeclaredDependencies` | step 7 |
| Root devDependency (`prettier`) in lib: check:deps passes, only `noUndeclaredDependencies` fails | step 7 |
| Relative `../lib/index` from widgets passes check:deps, check:lint and check:types | step 7, `gap-check-types.log` |
| Every rule the bullet lists exists and fails by name | `prove-all.log` (69/69) |
| `pnpm code-check` exits 0 with no warnings | `code-check.log` (baseline `baseline-code-check.log`, also 0) |

`lint-and-deps-probe.sh` is the probe script for steps 6–7. It writes one temporary file, runs
`check:deps` and `check:lint`, deletes the file, and checks `git status` is unchanged.

## Decisions and deviations

- `.docs/CODING_WORKFLOW.md` and `.docs/ARCH_DIAGRAMS.md` unchanged: neither names Biome as the
  import checker or lists `code-check`'s parts (step 1's grep covers all Markdown). Per A5.3.
- `.docs/TESTING.md` unchanged (A5.4).
- Added the Node-modules bullet (not in the plan): the old bullets were Enforcement's only home for
  those facts, and the Biome rules stay. The reviewer agreed.
- Edited the line-89 Why line and the "Package dependencies" bullet (outside the plan's list), as
  the coordinator allowed, because the probes show they overclaimed.
- No rule added for the relative-path gap (that's a new node): see `HANDOFF.md`.
- No module counts in the docs. No tests: docs only (`red-tests.md`).

## Unverified

- How the Markdown renders (checked only as Prettier-formatted source).
- Whether `pnpm test` would notice the relative-path gap probe (not run on it).
