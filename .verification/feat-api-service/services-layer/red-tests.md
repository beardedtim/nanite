# Red tests: services-layer

Each break was applied by `red.py` (in this folder), which backs up the file, applies one change, runs
only the guarded test (`pnpm exec vitest run -t "<test>"` in `services/api`), restores the backup and
checks it with `cmp`. Each log holds the diff of the break, the full test output and the `cmp` result.

## `migrate` applies every migration to an empty database

- **Bug:** `services/api/src/migrate.ts`: `return [];` before the loop that applies migrations.
- **Red:** `test/migrate.test.ts > migrate > applies every migration to an empty database`,
  `AssertionError: expected false to be true` (the `notes` table is missing). Exit 1.
- **Restore:** `cmp` exit 0, identical. Log: `red-1-applies-every-migration.log`.

## `migrate` applies nothing the second time

- **Bug:** `services/api/src/migrate.ts`: `for (const name of files.filter((file) => !done.has(file)))`
  → `for (const name of files)` (the `schema_migrations` check is skipped).
- **Red:** `applies nothing the second time`, `PostgresError: relation "notes" already exists`. Exit 1.
- **Restore:** `cmp` exit 0, identical. Log: `red-2-applies-nothing-twice.log`.

## `migrate` finds its migrations from any working directory

The test changes directory, then calls `vi.resetModules()` and imports `../src/migrate` again, so
anything the module reads from the working directory at import sees the new one (review round 1).

- **Bug (the plan's):** `join(import.meta.dirname, "..", "migrations")` →
  `join(process.cwd(), "migrations")`.
- **Red:** `finds its migrations from any working directory`,
  `Error: ENOENT: no such file or directory, scandir '/tmp/migrations'`. Exit 1.
- **Restore:** `cmp` exit 0, identical. Log: `red-3-any-working-directory-plan-break.log`.
- **Second bug:** the same line → `"./migrations"` (resolved when the files are read).
- **Red:** the same test, `Error: ENOENT: no such file or directory, scandir './migrations'`. Exit 1.
- **Restore:** `cmp` exit 0, identical. Log: `red-3-any-working-directory-relative-path.log`.

## The API answers an unknown route with 404 and an error body

- **Bug:** `services/api/src/api.ts`: the `app.notFound(...)` call removed.
- **Red:** `test/api.test.ts > the API > answers an unknown route with 404 and an error body`,
  `SyntaxError: Unexpected non-whitespace character after JSON at position 4` (Hono's default 404
  body is the text `404 Not Found`). Exit 1.
- **Restore:** `cmp` exit 0, identical. Log: `red-4-unknown-route-404.log`.

## Lint: a service is standalone

- **Bug:** `import { cn } from "@nanite/lib";` (and a call to `cn()`) planted in
  `services/api/src/api.ts`.
- **Red:** `pnpm check:lint` exit 1, with this diagnostic (the other one, `noUndeclaredDependencies`,
  also fires):

  ```
  services/api/src/api.ts:1:20 lint/style/noRestrictedImports
    × a service is standalone: it imports no @nanite/* package, not even lib. Copy what it needs.
  ```

- **Restore:** `cmp` exit 0, identical. Log: `red-5-lint-standalone.log`.

## Lint: the rest of the override matrix

`plants.sh` plants one import per override, lints them with `--only=style/noRestrictedImports`, and
removes them (`lint-plants.log`, 7 errors):

| Planted import                                                         | Result                    |
| ---------------------------------------------------------------------- | ------------------------- |
| `@nanite/lib` in `services/api/src/`                                   | error: a service is standalone |
| `testcontainers` in `services/api/src/`                                | error: Testcontainers is for a service's slow tests |
| `testcontainers` in `services/api/test/`                               | allowed                   |
| `react` in `services/api/test/`                                        | error: a service is standalone and has no UI |
| `postgres` in `packages/adapters/storage/`                             | error: belongs to services |
| `postgres` in `packages/adapters/http/*.contract.test.ts`              | allowed                   |
| `@nanite/service-api` in `packages/adapters/http/test/`                | allowed                   |
| `hono` in `packages/adapters/http/*.contract.test.ts`                  | error: serving HTTP belongs to services |
| `@nanite/service-api` in `apps/web/src/`                               | error: nothing imports a service at runtime |
| `hono` in `packages/components/`                                       | error: belongs to services |

A planted `node:fs` import under `services/api/src/` is not reported in a normal `biome lint` run
(`src/migrate.ts` itself imports `node:fs/promises` and lint is clean).
