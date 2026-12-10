# Summary: services-layer (plan step 1, Tooling, Docs)

## Files changed

- `.docs/adr/0002-services-are-a-layer-beside-apps.md` (new): why a service is not an app, that
  services stand alone, that the client's contract test decides the routes; options considered (an
  app in `apps/api`, a shared contract package); the Assistant from ADR 0001 joins this layer.
- `.docs/ARCHITECTURE.md`: services in the intro, the layers table, the import matrix (row and column,
  with a 🧪 "contract tests only" mark for adapters → services), the layout and naming, the
  third-party table, a `### services — services/<name>` section (MAY / MUST / MUST NOT, Why), and
  Enforcement (the new bans, the exemptions, the `services/*/index.ts` barrel).
- `.docs/TESTING.md`: "Services and contract tests", where those tests live, and `pnpm test:slow`
  under Tooling.
- `.docs/CODING_WORKFLOW.md`: the `test:slow` paragraph after the `code-check` one (plan wording).
- `pnpm-workspace.yaml`: `services/*`; catalog `@types/node 24.19.4`, `tsx 4.23.15`, `hono 5.0.0`,
  `@hono/node-server 2.1.11`, `postgres 4.3.0`, `testcontainers 12.2.2`,
  `@testcontainers/postgresql 12.2.2`.
- `package.json`: `test:slow` (`pnpm --recursive test:slow`). `pnpm-lock.yaml` from `pnpm install`.
- `biome.jsonc`: `hono`, `@hono/**`, `postgres`, `testcontainers`, `@testcontainers/**` and
  `@nanite/service-api` banned in all four existing `noRestrictedImports` overrides; new overrides for
  the adapters' contract tests, `services/**`, and `services/api/test/**` + `vitest.config.ts`;
  `noBarrelFile` off for `services/*/index.ts`.
- `services/api/` (new): `package.json` (`@nanite/service-api`; `check:types`, `test:slow`, no
  `test`), `tsconfig.json` (`lib: ["ES2023"]`, `types: ["node"]`, no DOM), `vitest.config.ts`,
  `AGENTS.md`, `index.ts`, `src/api.ts` (`createApi`: `notFound`, `onError`), `src/migrate.ts`,
  `migrations/0001_notes.sql`, `test/globalSetup.ts`, `test/database.ts` (`freshDatabase`,
  `emptyDatabase`), `test/migrate.test.ts` (3), `test/api.test.ts` (1).

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| `pnpm test:slow` passes the 3 migrate tests and the 404 test | `test-slow.log` (4 passed, exit=0) |
| The slow tests pass 5 runs in a row | `repeat-runs.log` |
| Without Docker, `test:slow` fails in under a second with the Docker message, and no `docker info` dump | `test-slow-no-docker.log` (exit=1, 0.64 s) |
| Each of the 4 tests goes red under its plan break, restored byte-identical | `red-tests.md`, `red-1…4-*.log` (break 3 also under a relative path) |
| A planted `@nanite/lib` import gives `noRestrictedImports` with "a service is standalone" | `red-5-lint-standalone.log` |
| Every override in the matrix bans or allows what the plan says | `lint-plants.log`, `plants.sh` |
| `code-check` is green without Docker | `code-check-no-docker.log` (exit=0) |
| Final `code-check` is green with no diagnostics, and type-checks and lints the service | `code-check.log` (exit=0; `services/api check:types` ran) |
| `apps/web` is unchanged | `git diff --stat main -- apps/web` printed nothing (by hand) |
| Hono's types compile with no DOM `lib` | `code-check.log` (`services/api check:types`) |

Test counts: `services/api` 0 → 4 (slow tests). use-cases 133, components 34, adapters 65, widgets
39, features 60, apps/web 33: unchanged (`00-baseline-code-check.log` vs `code-check.log`).

## Deviations

- `globalSetup` uses `PostgreSqlContainer` from `@testcontainers/postgresql` with the ParadeDB image
  (the plan names both packages; it does not say which starts the container).
- The services override also bans `wouter`, `@tiptap/**`, `react-markdown` and `remark-gfm` as UI
  libraries (Definition of done 5: "a UI library"), and bans Testcontainers outside a service's
  `test/`, which the plan's exemption implies.
- Vitest runs the service with `pool: "forks"`, because the working-directory test calls
  `process.chdir`, which worker threads do not allow.
- `migrate` returns the names it applied, so `main.ts` can log them (manual steps 1 and 7).
- The migration's column comment does not cite "decision 10", which only exists in the plan.

## Review round 1 (`REVIEW-1.md`)

- The working-directory test reloads `migrate` (`vi.resetModules()` + `await import`) after
  `process.chdir`, so the plan's `join(process.cwd(), "migrations")` break now goes red.
- `api.test.ts`: the comment about the client that never connects sits on `neverUsed`.
- ARCHITECTURE.md, services MAY: Testcontainers is for a service's tests only
  (`services/<name>/test/**`; the Biome override names `services/api/test/**`, the only service).
- The Docker error has no `cause`, so the message is not followed by the `docker info` output. The
  `useErrorCause` info is suppressed with a `biome-ignore` that gives the reason.

- After round 1, the first no-Docker `code-check` failed once in `packages/features` (untouched):
  Chromium's iframe for `chat/chat.test.tsx` did not become ready within 60 s
  (`code-check-no-docker-flaky-iframe.log`). The re-run passed (`code-check-no-docker.log`), and so
  did the final `code-check.log`.

## Unverified

- `onError` (500 body and `log` call) is built but untested here; `notes-routes` adds its test.
- Many concurrent `CREATE DATABASE … TEMPLATE` calls: two test files in parallel never collided in 6
  runs, but no retry on `55006` exists if more files collide later.
