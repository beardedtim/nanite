# Manual test steps: `@nanite/lib` with `Result`, and no type parameter named `Result`

Run every command from the worktree root. No dev server is needed: this node has no UI.

## Setup

```sh
pnpm install --frozen-lockfile
```

**Expect:** exit 0.

## Steps

1. `pnpm --filter @nanite/lib test`
   **Expect:** `Test Files  1 passed (1)`, `Tests  6 passed (6)`, exit 0.
2. `pnpm --filter @nanite/lib check:types; echo exit=$?`
   **Expect:** `exit=0`. This is where the type-level tests (narrowing, assignability, `ok()` is
   `Result<void, never>`) are checked.
3. `cat packages/lib/index.ts packages/lib/result/result.ts`
   **Expect:** `index.ts` exports only `err`, `ok` and `type Result`. `Result<T, E>` is
   `{ readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E }`, as in the
   "lib" section of `.docs/ARCHITECTURE.md`. No `import` in either file.
4. Steps 4a-4c ask plain `node`, run from inside one consumer package each, where `@nanite/lib`
   resolves. Don't use `pnpm exec` or a `node_modules/.bin` shim here: both put
   `node_modules/.pnpm/node_modules` on `NODE_PATH`, where pnpm also links `@nanite/lib`, so
   resolution there succeeds with or without the dependency. ESM resolution (`import.meta.resolve`)
   ignores `NODE_PATH`. (log: `resolve-lib.log`)

   4a. `(cd packages/use-cases && node --input-type=module -e 'console.log(import.meta.resolve("@nanite/lib"))'); echo exit=$?`
   **Expect:** `file:///<worktree>/packages/lib/index.ts`, then `exit=0`.

   4b. `(cd packages/adapters && node --input-type=module -e 'console.log(import.meta.resolve("@nanite/lib"))'); echo exit=$?`
   **Expect:** the same path, then `exit=0`.

   4c. `(cd apps/web && node --input-type=module -e 'console.log(import.meta.resolve("@nanite/lib"))'); echo exit=$?`
   **Expect:** the same path, then `exit=0`.

5. `(cd services/api && node --input-type=module -e 'console.log(import.meta.resolve("@nanite/lib"))' 2>&1 | grep -o "Cannot find package '@nanite/lib'")`
   **Expect:** `Cannot find package '@nanite/lib'`. `services/api` has no dependency on lib, so this
   is the control for step 4. It prints the same line with
   `NODE_PATH=$PWD/../../node_modules/.pnpm/node_modules` set (see `resolve-lib.log`).
6. `grep -n '"@nanite/lib"' packages/use-cases/package.json packages/adapters/package.json apps/web/package.json`
   **Expect:** one `"@nanite/lib": "workspace:*"` line in each, under `dependencies`.
7. `grep -c 'packages/lib' .docs/ARCH_DIAGRAMS.md`
   **Expect:** `0`. The sentence "no `packages/lib` package exists yet" is gone.
8. Step 2's check, no type parameter is named `Result`:
   `git grep -nE "<([A-Za-z]+, )*Result(,|>|\s+extends|\s*=)" -- '*.ts' '*.tsx'; echo exit=$?`
   **Expect:** no lines, then `exit=1`. The regex matches only type-parameter declarations. The
   plan's grep, `<Result\b|, Result>|Result extends`, also matches uses of the type, such as
   `Promise<Result<…>>`, so it is not used as the check (SUMMARY.md, deviation 1). (log:
   `step2-grep.log`)
9. `pnpm code-check; echo exit=$?`
   **Expect:** `exit=0`, no warnings. Test counts: lib 6, use-cases 235, adapters 128, web 46,
   components 34, widgets 41, features 71. (log: `code-check.log`)

## Not covered

- The `lib` import rule (lib may import no `@nanite/*` package) is not proven here; plan Step 1.6
  moved to node `a4-drop-biome-imports` (Deviation G3).
- Nothing imports `@nanite/lib` in source yet; nodes b3 to b6 will.
