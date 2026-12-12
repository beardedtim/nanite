# Summary: a4-drop-biome-imports (Plan Step A4, plus Part B Step 1.6 per Deviation G3)

## Files changed

- `.biome/use-cases-type-only.grit`: deleted.
- `biome.jsonc`: every `noRestrictedImports` block is gone, along with the override that loaded the
  GritQL plugin, the comment about overrides replacing options, and the overrides that had nothing
  left in them (`apps/**`+`packages/**`, components, widgets+features, use-cases, adapters,
  `services/api/test/**`). Three overrides stay, cut down to what they still set: `noBarrelFile` on
  `index.ts`; `noNodejsModules` in the adapter contract tests; and `noNodejsModules`,
  `noProcessGlobal` and `noProcessEnv` in `services/**`. The tooling-config override is unchanged.
  `useImportType` stays on (preset `all`, never turned off). The root `plugins` list
  (`no-module-mocks`, `no-test-ids`) is unchanged.
- No source or test files changed. Test counts are the same before and after: lib 6, components 34,
  use-cases 235, adapters 128, widgets 41, features 71, web 46 (`baseline-code-check.log`,
  `code-check.log`).

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| Every non-import override setting survives (same multiset of `"…": "off"` entries in `overrides`) | diff of the `"off"` entries before and after was empty (run in session, not saved); `git diff biome.jsonc` removes only import-rule lines |
| `pnpm check:lint` and `pnpm check:deps` pass | `code-check.log` (228 modules, 707 dependencies) |
| Matrix, third-party, type-only and lib rules fail by name through dependency-cruiser alone | `four-rules-after.log` |
| Biome no longer reports them (it reported the first three before) | `four-rules-before.log` vs `four-rules-after.log` |
| lib rule proved on the real `packages/lib/index.ts` (Step 1.6, G3); file restored byte-identical | `four-rules-after.log`, `four-rules-before.log` |
| All 69 dependency-cruiser probes still pass | `prove-all.log` (`probes passed=69 failed=0`) |
| An inline `import { type X }` still fails `check:lint` through `useImportType` | `inline-type-check-lint.log` |
| Final code-check exits 0 with no diagnostics | `code-check.log` |

## Deviations

- The plan's A4.3 asks for three rules. This node proves four: the lib rule (Step 1.6) is the
  fourth, run on the real `packages/lib/index.ts` rather than on a probe file.
- Biome never had a rule for `lib`, so for the lib case "Biome no longer reports it" holds trivially.
  Both logs show Biome reporting only unrelated rules there (`noUndeclaredDependencies`,
  `useImportsFirst`, `useExportsLast`).
- In `prove-all.log`, the `--inline-type` probe's `biome lint` now exits 0, where a3's exited 1. The
  deleted GritQL plugin used to flag `import { type X }` too, as an error. `useImportType` alone is
  a warning, and `check:lint` runs with `--error-on-warnings`, so it still fails
  (`inline-type-check-lint.log`). The probe still passes, because it checks for the rule name.

## Unverified

- none
