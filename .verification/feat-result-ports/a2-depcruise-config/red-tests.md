# Red checks: a2-depcruise-config

This node adds config and a script, not tests. Each behaviour was broken on purpose to show the
check catches it. `.dependency-cruiser.mjs` was backed up to the scratchpad before each break,
restored afterwards, and confirmed byte-identical with `cmp` (`restored-identical` in each log).

## A violation fails `check:deps`, and `check:deps` fails `code-check`

- Break: in `.dependency-cruiser.mjs`, `forbidden: []` replaced by a probe rule forbidding any
  import of `^packages/use-cases/` (formatted with Prettier so `check:fmt` passes).
- `pnpm check:deps` exit=218:
  `x 218 dependency violations (218 errors, 0 warnings). 198 modules, 475 dependencies cruised.`
  (`red-probe-check-deps.log`)
- `pnpm code-check` exit=218: it ran check:fmt, then check:lint, then check:deps, which failed, and
  never reached check:types or test. (`red-probe-code-check.log`)
- Restore: `cmp` identical.
- After review 1: the same probe rule lives in `probe.dependency-cruiser.mjs`, which imports the real
  config. Run with `--config`, it gives the same 218 violations and exit=218, and the real config's
  sha256 is unchanged (second block of `red-probe-check-deps.log`).

## `tsPreCompilationDeps: true` counts `import type`

- Break: delete the `tsPreCompilationDeps: true,` line.
- Result: `typeOnly=0`, deps 475 → 326 (149 type-only edges dropped). As committed: `typeOnly=149`.
  (`options-check.log`)
- Restore: `cmp` identical.

## `enhancedResolveOptions` resolves subpath exports

- Break: delete the `enhancedResolveOptions` block.
- Result: `unresolved=17` (`vitest/browser`, `wouter/memory-location`,
  `wouter/use-browser-location`, `@vitejs/plugin-react`), the 17 the plan predicts.
  As committed: `unresolved=0`. (`options-check.log`)
- Restore: `cmp` identical.
