# Hand-off notes from services-layer

## For `notes-routes`

- `createApi(dependencies: ApiDependencies)` in `services/api/src/api.ts` takes `{ sql, log }`, but
  only `log` is used so far (in `onError`). Mount the notes routes there, using `dependencies.sql`.
  `notFound` and `onError` are in place; the 500 body is `{ "error": "Something went wrong." }` and the
  log message is `"Request failed"`.
- `migrate(sql)` returns the names of the migrations it applied (`[]` when there were none), so
  `main.ts` can log "applied …" or "no migration applied" for manual steps 1 and 7.
- `migrate` runs `create table if not exists schema_migrations`, which makes Postgres send a NOTICE
  on every run after the first. postgres.js prints notices with `console.log` unless the client has
  `onnotice` set, so give `main.ts`'s client an `onnotice` that ignores it or routes it to `log`.
- Test helpers: `freshDatabase()` and `emptyDatabase()` in `services/api/test/database.ts` (each
  closes its client when the test ends). `globalSetup.ts` provides `databaseUrl` (the server's
  default database). Vitest runs with `pool: "forks"`.
- `services/api/package.json` has `hono` and `postgres` in `dependencies`; add `zod` and
  `@hono/node-server`, `tsx` (catalog entries exist) when you import them. Name a status code as a
  constant (`noMagicNumbers`), as `api.ts` and `api.test.ts` do.

## For `http-notes-contract`

- Biome already exempts `packages/adapters/**/*.contract.test.ts` and `packages/adapters/http/test/**`:
  they may import `@nanite/service-api`, `postgres`, `testcontainers` and `@testcontainers/*`, and
  Node modules (`noNodejsModules` off). `hono` stays banned there. `noProcessGlobal` and
  `noProcessEnv` are still on in those files; if the copied `globalSetup.ts` needs `process`, add them
  to that override in `biome.jsonc`.
- `services/api/test/globalSetup.ts` and `database.ts` are the shapes to copy. The Docker check
  (`docker info`) runs before Testcontainers so the message is clear.
- `postgres("postgres://nobody@localhost:1/nowhere")` never connects until a query runs; `api.test.ts`
  uses that for an API whose routes never reach the database.
