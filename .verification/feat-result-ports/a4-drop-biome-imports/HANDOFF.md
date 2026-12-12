# Hand-off notes from a4-drop-biome-imports

## For a5-docs-depcruise

- `.docs/ARCHITECTURE.md` (Enforcement, lines ~466-494) still describes the `noRestrictedImports`
  bullets, the sentence about overrides replacing options, and `.biome/use-cases-type-only.grit`.
  All three are gone from the config now.
- An all-inline `import { type X }` in widgets, features or adapters is now caught only by Biome's
  `useImportType`, a warning that `check:lint` fails through `--error-on-warnings`.
  dependency-cruiser lets it through.

## For b7 (no-adapter-throw plugin)

- `biome.jsonc` `overrides` now holds four entries: barrel `index.ts`, adapter contract tests
  (`noNodejsModules`), `services/**`, and tooling config. Nothing else matches
  `packages/adapters/**`, so a new override with `"plugins": ["./.biome/no-adapter-throw.grit"]` can
  go anywhere. Plugins in an override add to the root list.
