# Summary: a2-depcruise-config (Step A2)

## Files changed

- `.dependency-cruiser.mjs` (new): `forbidden: []` and the four options from the plan
  (`tsPreCompilationDeps`, `enhancedResolveOptions`, `doNotFollow`, `exclude`).
- `package.json`: new `check:deps` script (`depcruise apps packages services`), and `code-check`
  runs it after `check:lint`.
- `biome.jsonc`: `.dependency-cruiser.mjs` added to the tooling-config override, because Biome
  warned `noDefaultExport` on it.

## Claims and evidence

- `pnpm check:deps` exits 0 with no warning, and parses TypeScript (198 modules, 475 dependencies):
  `code-check.log`.
- `pnpm code-check` runs `check:deps` between `check:lint` and `check:types`, and exits 0 with no
  diagnostics: `code-check.log`.
- A violation fails `check:deps` (exit 218) and stops `code-check`: `red-probe-check-deps.log`,
  `red-probe-code-check.log`, `red-tests.md`.
- `tsPreCompilationDeps` counts 149 type-only edges, and `enhancedResolveOptions` removes 17 false
  unresolvables: `options-check.log`.
- Tests unchanged against the baseline (use-cases 235, components 34, adapters 128, widgets 41,
  features 71, web 46): `baseline-code-check.log`, `code-check.log`.

## Deviations

- Added `biome.jsonc` override entry (the plan allows this in A2 step 4).
- Each option in the config carries a one-line comment saying why it is there; the plan didn't ask
  for this.

## Unverified

- The `exclude` pattern is not exercised: no `dist` or `.verification` folder sits under
  `apps`, `packages` or `services` today.
