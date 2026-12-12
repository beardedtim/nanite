# Summary: b1-lib (plan Part B, Steps 1 and 2; Step 1.6 moved to a4 per G3)

## Files changed

### Step 1: "Create @nanite/lib with Result, ok and err"

- `packages/lib/package.json`, `tsconfig.json`, `tsconfig.source.json`, `vitest.config.ts` (new;
  the three config files copied unchanged from `packages/use-cases`, so `tsconfig.source.json`
  includes `../../typecheck/no-node-globals.ts`)
- `packages/lib/index.ts` (new): exports `err`, `ok`, `type Result`
- `packages/lib/result/result.ts` (new): the plan's code, plus a doc comment on `Result`
- `packages/lib/result/result.test.ts` (new): 6 tests
- `packages/use-cases/package.json`, `packages/adapters/package.json`, `apps/web/package.json`:
  `"@nanite/lib": "workspace:*"` in `dependencies`
- `pnpm-lock.yaml`: from `pnpm install`
- `.docs/ARCH_DIAGRAMS.md`: deleted the sentence "`lib` is part of the design, but no
  `packages/lib` package exists yet." (and its blank line)

### Step 2: "Rename type parameters so none shadows Result"

`Result` -> `Returned` in the eight files the plan names, nothing else:
`packages/use-cases/notes/reportingFailures.ts`,
`packages/use-cases/identity/reportingSessionFailures.ts`,
`packages/use-cases/system/testPorts.ts`,
`packages/adapters/storage/localStorageNotesRepository.ts`,
`apps/web/src/state/{drain.ts,useNotesState.ts,SessionStateProvider.tsx,serialQueue.ts}`.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| Baseline before any edit: `code-check` exit 0; use-cases 235, adapters 128, web 46, components 34, widgets 41, features 71 tests | `baseline-code-check.log` |
| `pnpm --filter @nanite/lib test` passes, 6 tests | `code-check.log` (`packages/lib test: Tests 6 passed (6)`) |
| Each lib behaviour's test goes red under a deliberate bug and the file restores byte-identical | `red-tests.md`, `red-tests.log` |
| lib passes `check:types` against both tsconfigs (incl. no Node globals) | `code-check.log` lines 25-30 |
| use-cases, adapters and web resolve `@nanite/lib` by name through their own `node_modules`; `services/api`, without the dependency, does not, even with pnpm's `NODE_PATH` set | `resolve-lib.log` (plain `node`, `import.meta.resolve`) |
| No type parameter is named `Result` anywhere (declarations-only grep exits 1) | `step2-grep.log` |
| Final `pnpm fmt` then `pnpm code-check`: exit 0, no warnings; other packages' test counts unchanged from baseline | `code-check.log` |

## Deviations

1. **The Step 2 grep as written does not "find nothing".** `git grep -nE "<Result\b|, Result>|Result extends"`
   still matches uses of the `Result` type, not type parameters: `.docs/ARCHITECTURE.md:270`
   (`Promise<Result<T, E>>`, there before this node), `packages/lib/result/result.test.ts:18,37,64,67`
   (`<Result<void, never>>`, `Promise<Result<number, Failure>>`, `Extract<Result<…>>`), and evidence files under
   `.verification/`. A declarations-only regex,
   `<([A-Za-z]+, )*Result(,|>|\s+extends|\s*=)` over `*.ts`/`*.tsx`, finds nothing, and
   `git grep -nw Result` over `*.ts`/`*.tsx` outside `packages/lib` and `.verification/` finds
   nothing (both in `step2-grep.log`, which excludes `.verification/` so it cannot match itself).
   The manual Step 2 check uses the declarations-only regex. Later nodes will add more `Promise<Result<…>>` matches, so that grep stops
   being a useful check once ports use `Result`.
2. **Test seam.** `result.test.ts` imports from `../index` (the package's public entry), not
   `./result`, so it also covers what `index.ts` exports.
3. **Narrowing test shape.** Biome's `noConditionalExpect` forbids `expect`/`expectTypeOf` inside
   an `if`, so narrowing is checked by a helper that reads `value`/`error` only after checking `ok`
   (compiles only if narrowing works) plus unconditional `expectTypeOf<Extract<…>>` for the exact
   types. Both went red under the narrowing bug.
4. **How resolution is proven (changed at acceptance).** The first version of manual steps 4-5 ran
   a script with `pnpm --filter <pkg> exec tsx --eval`. That proved nothing: `pnpm exec` and the
   `node_modules/.bin/tsx` shim put `node_modules/.pnpm/node_modules` on `NODE_PATH`, and pnpm links
   `@nanite/lib` there too, so the script resolved from any workspace once the lockfile was installed
   fresh (the orchestrator saw the `service-api` control pass). Steps 4-5 now use plain `node` with
   `import.meta.resolve`, run from inside each package; ESM resolution ignores `NODE_PATH`. The
   script `resolve-lib.ts` is deleted. Values returned at runtime are covered by lib's own tests.
5. `pnpm test:slow` not run: no file in `packages/adapters/AGENTS.md`'s list changed
   (`storage/localStorageNotesRepository.ts` is not on it, and the change is a rename).

## Unverified

- **Test-first order.** The lib test was run before `index.ts` and `result.ts` existed and failed
  (`Test Files 1 failed`, `../index` not found), but that output was not saved. `red-tests.md`
  shows each test can fail; it does not show the order the files were written in.
