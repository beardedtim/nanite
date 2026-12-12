# Hand-off notes from a5-docs-depcruise

## For the orchestrator (a gap, for a possible new node)

- A relative import of another package's entry passes every check:
  `import { ok } from "../lib/index";` (or `"../lib"`) in `packages/widgets/probe.ts` gives
  `check:deps` exit 0, `check:lint` exit 0 and `check:types` exit 0, though widgets doesn't list
  `@nanite/lib` (`manual-steps-run.log` step 7, `gap-check-types.log`). Only the `.ts`-suffixed
  form fails, in `check:types` (TS5097). `no-deep-imports` exempts any `packages/x/index.ts`, and
  Biome's `noUndeclaredDependencies` looks only at bare specifiers.
- A fix would be a dependency-cruiser rule forbidding a relative path that leaves the importer's
  package, for example `from.path "^(apps|packages|services)/([^/]+)/"` and
  `to.path "^(apps|packages|services)/"` with `pathNot "^$1/$2/"`, limited to non-bare imports.
  The layer rules already catch a relative import into a layer the importer may not use, so the
  gap is only for allowed layers.
- `ARCHITECTURE.md` "Package dependencies" names this gap. Update that bullet if the rule lands.
- A root devDependency (`prettier`, `vite`, `vitest`, …) imported from a package that doesn't
  list it is caught only by Biome's `noUndeclaredDependencies`, not by dependency-cruiser. The doc
  says so.
