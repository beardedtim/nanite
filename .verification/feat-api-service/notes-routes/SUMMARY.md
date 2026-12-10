# Summary: notes-routes (plan step 2, "The notes API", config)

## Files changed

- `services/api/src/notes/wire.ts` (new): `putNoteSchema` (lowercase UUIDv7 `id`, `title`, `body`,
  `createdAt`/`updatedAt` as `z.iso.datetime({ precision: 3 })`, any other field kept as JSON via
  `.catchall(z.json())`); `lookupIdSchema` (`z.uuid()`) for `GET`/`DELETE`; `toStored` (split known
  fields from unknown) and `toSent` (`{ ...unknownFields, ...known }`).
- `services/api/src/notes/store.ts` (new): `listNotes`, `getNote`, `upsertNote`
  (`insert … on conflict (id) do update`), `deleteNote`. Columns aliased to camelCase; timestamps read
  back with `toISOString()`.
- `services/api/src/notes/routes.ts` (new): `notesRoutes(sql)`, the four routes with the statuses in
  the plan's table; malformed JSON is caught in `PUT` and answered with 400.
- `services/api/src/api.ts`: mounts `app.route("/notes", notesRoutes(dependencies.sql))`.
- `services/api/src/config.ts` (new): `readConfig(process.env)`, zod-checked `DATABASE_URL`
  (default `postgres://postgres:postgres@localhost:9999/nanite`) and `PORT` (default 8787).
- `services/api/src/main.ts` (new): config → `postgres(…, { onnotice: ignore })` → `migrate` (logs
  `Applied migrations: …` or `No migration applied.`) → `serve` (`Listening on http://localhost:<port>`);
  on SIGINT/SIGTERM closes the server and the pool. Logs failures to `process.stderr`, no `console`.
- `services/api/compose.yaml` (new): ParadeDB `0.28.0-pg18`, `9999:5432`, named volume, compose
  project `nanite-api`, a `pg_isready` healthcheck over TCP.
- `services/api/test/notes.test.ts` (new): the plan's 11 tests.
- `services/api/test/unstorable-notes.test.ts` (new, review round 1): 8 tests (one 7-case `it.each`
  plus `__proto__`) for bodies Postgres cannot store.
- `services/api/test/notes.ts` (new, review round 1): shared helpers (`runningApi`, `put`, `listed`,
  the `groceries` fixture), split out so both test files stay under Biome's 300-line limit.
- `services/api/package.json`: scripts `dev` (`tsx watch src/main.ts`), `start` (`tsx src/main.ts`);
  dependencies `@hono/node-server`, `tsx`, `zod` (all `catalog:`).
- `package.json`: `dev:api`. `pnpm-lock.yaml`: from `pnpm install`.

`services/api/index.ts` is unchanged (it already exports `createApi`, `migrate` and their types).

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| The 11 `notes.test.ts` and 8 `unstorable-notes.test.ts` tests pass under `pnpm test:slow` (23 service tests in all) | `test-slow.log` |
| The slow tests pass 5 runs in a row | `repeat-runs.log` |
| Each test goes red under its break (11 plan breaks, 11b, 1b, and 6 round-1 breaks); restores are byte-identical | `red-tests.md`, `red-*.log`, `red.py` |
| Manual steps 1–7 pass against `PORT=5202 pnpm dev:api` on a fresh dev database | `manual-run.log`, `dev-api-1.log`, `dev-api-2.log` |
| Step 8 (`docker compose … down`) removes the container and network | `manual-run.log` "step 8" (the `nanite-api_database` volume was then removed by hand) |
| SIGTERM (`pnpm start`) and Ctrl-C/SIGINT (`pnpm dev:api`) both run the shutdown: `Stopping.` is printed and the process exits | `start-sigterm.log`, `dev-api-1.log`, `dev-api-2.log` |
| `api.routes` is exactly the four notes routes | `HANDOFF.md` (printed with a scratch script, by hand) |
| `code-check` green with Docker and without (`DOCKER_HOST=unix:///nonexistent`) | `code-check.log`, `code-check-no-docker.log` |
| `apps/web` and `packages/` unchanged | `git status` shows no change there (by hand) |

Test counts: `services/api` 4 → 23 slow tests (`00-baseline-test-slow.log` → `test-slow.log`).
`pnpm test` packages unchanged: use-cases 133, components 34, adapters 67, widgets 39, features 60,
apps/web 33 (`code-check.log`).

## Deviations

- Manual step 1 uses `docker compose … up -d --wait`, and `compose.yaml` has a healthcheck, so the API
  never starts before Postgres accepts connections. The healthcheck uses `-h 127.0.0.1`, because the
  image's init-time server listens only on its Unix socket.
- `compose.yaml` sets `name: nanite-api`; otherwise compose names the project after the directory
  (`api`), which other projects could share.
- Manual step 3: the note comes back with the same fields and values, but its unknown fields come
  first in the JSON (decision 10's `{ ...unknown, ...known }`); key order is not preserved.
- `GET`/`DELETE` accept any UUID (`z.uuid()`) as a lookup ID, as the plan's table says ("not a UUID"
  never reaches SQL); only `PUT` requires a lowercase UUIDv7.
- Test 10 ("deleting an unknown or malformed ID is done") first deletes an existing note and checks
  the list is empty, so deletion itself is covered too.
- `config.ts` maps `DATABASE_URL`/`PORT` onto camelCase keys before zod checks them
  (`useNamingConvention`), with messages naming the variables. The default URL carries a
  `biome-ignore lint/security/noSecrets` with its reason (the dev database's password).
- `tsx` is a runtime `dependency`, since `start` runs through it (decision 14).
- `pnpm add` rewrote `pnpm-workspace.yaml` (sorted, comments dropped); it was restored with
  `git checkout`, and `pnpm install` left the lockfile consistent. `pnpm install` warns that the
  build scripts of `esbuild` (tsx's) and others are ignored; tsx runs without them.

## Review round 1 (`REVIEW-1.md`)

- `wire.ts` checks the raw body before the schema, recursively over every string and field name: a NUL
  character (U+0000) or a lone surrogate gives 400, not a Postgres 500 or a changed read-back. Lone
  surrogates are found with `/\p{Cs}/u`, which is what `!isWellFormed()` tests:
  `String.prototype.isWellFormed` is ES2024, and the service's `lib` is `ES2023` (a `services-layer`
  file this node does not own).
- A timestamp in year 0000 gives 400 (Postgres has no year 0).
- A field named `__proto__`, at any depth, gives 400 instead of being dropped.
- Test 1's note also carries unknown fields named `unknownFields` and `created_at` (break 1b).
- Corrected: Ctrl-C under `pnpm dev:api` does print `Stopping.` (my own logs showed it); step 7's
  **Expect** says so.
- `HANDOFF.md`: `GET`/`DELETE` match IDs case-insensitively (checked with a throwaway test on a real
  database: `GET` of the uppercase ID → 200 with the lowercase `id`, `DELETE` of it removed the note),
  and the new 400 texts (printed by an in-process probe).

## Unverified

- `main.ts` and `config.ts` have no automated test (plan: none asked); they are covered by the manual
  steps and the bad-`PORT` check in `MANUAL_TEST_STEPS.md`.
- The NUL `curl` in `MANUAL_TEST_STEPS.md` "Not covered" was not run against the dev server; the same
  response body was seen in-process and is asserted by the tests.
