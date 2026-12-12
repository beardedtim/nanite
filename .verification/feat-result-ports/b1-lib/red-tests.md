# Red tests: b1-lib

Each behaviour of `packages/lib/result/result.ts` was broken with one deliberate bug, the guarding
check was run from `packages/lib/`, and the file was restored from a backup and compared with `cmp`
(byte-identical every time). Full output: `red-tests.log`.

Type-level assertions (`expectTypeOf`, `@ts-expect-error`, declared return types) fail in
`pnpm check:types` (tsc over `tsconfig.json`, which includes the tests), not in Vitest, so those
rows use `check:types`.

| Behaviour | Deliberate bug in `result/result.ts` | Check | Failure excerpt |
| --- | --- | --- | --- |
| `ok(value)` holds its value | `return { ok: true, value: undefined };` | `pnpm vitest run` | `ok > holds the value it is given`: `expected { ok: true, value: undefined } to deeply equal { ok: true, value: 1 }` (4 failed) |
| `ok()` is `Result<void, never>` | overload returns `Result<undefined, never>` | `pnpm check:types` | `result.test.ts(18,38): error TS2344: Type 'Result<void, never>' does not satisfy the constraint ...` |
| `err(error)` holds its error | `return { ok: false, error: undefined as E };` | `pnpm vitest run` | `err > holds the error it is given`: `expected { ok: false, error: undefined } to deeply equal { ok: false, error: { …(2) } }` (3 failed) |
| `if (r.ok)` narrows | success branch `readonly ok: boolean` | `pnpm check:types` | `result.test.ts(56,35): error TS2339: Property 'error' does not exist on type 'Result<number, Failure>'.` and `(65,23): Type 'number' does not satisfy the constraint '"Expected: number, Actual: never"'` |
| `ok`/`err` assignable to a declared `Result`, sync and `async` | `ok<T>(value: T): Result<T, unknown>` | `pnpm check:types` | `result.test.ts(34,5)` and `(42,5)`: `TS2322: Type 'Result<number, unknown>' is not assignable to type 'Result<number, Failure>'.` (line 34 sync, line 42 async) |
| `value`/`error` unreadable before narrowing | error branch gains `readonly value?: undefined` | `pnpm check:types` | `result.test.ts(81,5): error TS2578: Unused '@ts-expect-error' directive.` |

Restore check: every block in `red-tests.log` ends `--- restored: cmp identical`.

Step 2 (renaming type parameters) adds no test and changes no behaviour; the existing suites and
`check:types` cover it (see `code-check.log`).
