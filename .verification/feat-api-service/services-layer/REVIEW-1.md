VERDICT: CHANGES REQUESTED

# Review 1: services-layer

Reviewed the uncommitted changes in `.worktrees/services-layer` against their base `afd537c` (the
merge base with `feat/api-service`). `feat/api-service` has since gained `uuidv7-ids`
(`packages/adapters/system/ids*.ts`). That node touches no file this node changes, so `git diff
feat/api-service` also lists those files, but that is not a conflict. Every untracked file was read.

## Check commands (run by the reviewer, unpiped)

| Command | Exit | Notes |
| --- | --- | --- |
| `DOCKER_HOST=unix:///nonexistent timeout 600 pnpm code-check` | **0** | Prettier clean. Biome "Checked 179 files", no diagnostics. `services/api check:types` ran. use-cases 133, components 34, adapters 65, widgets 39, features 60, apps/web 33 (same as the baseline). |
| `timeout 900 pnpm test:slow` (Docker running) | **0** | `services/api`: 2 files, 4 tests passed, 3.48 s. |
| `DOCKER_HOST=unix:///nonexistent pnpm test:slow` | **1**, after 0.65 s | Prints `Error: pnpm test:slow needs Docker running (the slow tests use a real ParadeDB database).` No Testcontainers trace (see nit 3). |

Afterwards no Testcontainers ParadeDB container or Ryuk container was left: `docker ps -a` lists only
the two long-running `spot-*` ParadeDB containers that were there before the run.

## Findings

### should-fix 1: the working-directory test misses the regression the plan names

- **Where:** `services/api/test/migrate.test.ts:33-44`, and recorded deviation 1 (break 3).
- **Defect:** the test calls the statically imported `migrate` after `process.chdir`. `migrate.ts`
  computes its path when the module loads, while the working directory is still `services/api`. So
  the plan's break, `join(process.cwd(), "migrations")`, stays green. I reproduced it in a scratch
  copy: `Tests 1 passed`. The implementer replaced the break with `"./migrations"` and kept the test
  as it was.
- **Failure scenario:** someone "simplifies" the path constant to `join(process.cwd(), "migrations")`.
  The test stays green. Then `tsx services/api/src/main.ts`, started from the repo root (or a
  container whose working directory is elsewhere), fails with `ENOENT … /migrations`. That is exactly
  the bug the test's title promises to catch.
- **Definition of done:** item 6 says each test goes red against "the deliberate break named in its
  step". For this test, it does not.
- **Fix (probed):** in the test, import a fresh module after changing directory. The three steps:
  1. `process.chdir(tmpdir())`
  2. `vi.resetModules()`
  3. ``const fresh = await import("../src/migrate")``, then `await fresh.migrate(sql)`

  In a scratch copy, this test:
  - is green on the clean code;
  - goes red under the plan's break (`ENOENT … scandir '/tmp/migrations'`);
  - goes red under the implementer's break (`ENOENT … scandir './migrations'`).

  Re-record red 3 with the plan's break, and drop the deviation from `SUMMARY.md`.

### nit 1: a comment sits on the wrong constant

- **Where:** `services/api/test/api.test.ts:5-9`.
- **Defect:** the comment "No route here reaches the database, and postgres.js connects lazily…" sits
  above `const notFound = 404`, not above `neverUsed`.
- **Fix:** move it down two lines.

### nit 2: the services MAY list leaves out the Testcontainers limit

- **Where:** `.docs/ARCHITECTURE.md:370`.
- **Defect:** the services MAY list says a service may use "any catalog entry that is not React or
  UI". Biome also bans `testcontainers` / `@testcontainers/*` outside `services/api/test/**`, and only
  Enforcement mentions that. The exemption is hard-coded to `services/api/`, as the plan specifies,
  so a second service will need its own override.
- **Fix:** add a short clause to the MAY line, such as "Testcontainers only in its `test/`".

### nit 3: the no-Docker failure prints a lot after the message

- **Where:** `services/api/test/globalSetup.ts:25-28`.
- **Defect:** the error carries `{ cause }`, so Vitest also prints the Node `execFile` stack and the
  serialized `docker info` stdout and stderr, about 40 lines after the message. This meets Definition
  of done item 2 (it is not a Testcontainers trace, and the message comes first), so it is optional.
- **Optional fix:** put the `docker info` stderr in the message itself.

## Checked and found sound

- **Biome override matrix, proved with planted imports.** In a scratch copy I planted one file per
  override, holding every relevant import, and linted with `--only=style/noRestrictedImports`
  (102 diagnostics):
  - **The four existing overrides:**
    - `apps/**` + `packages/**` (checked in `apps/web/src`):
      - still bans deep `@nanite/lib/deep`, `@tiptap/react`, `react-markdown` and `remark-gfm`;
      - now also bans `@nanite/service-api`, `hono`, `@hono/node-server`, `postgres`,
        `testcontainers` and `@testcontainers/postgresql`;
      - still allows `react`, `wouter` and `@nanite/lib`.
    - `components`:
      - still bans `wouter`, `@nanite/use-cases` and deep imports;
      - now also bans all the new ones;
      - still allows `@tiptap/react`, `react-markdown` and `react`.
    - `widgets` and `features`: still ban `wouter`, deep imports, TipTap and Markdown, and now ban all
      the new ones. Both allow `react`.
    - `use-cases` and `adapters/storage`: still ban `wouter`, deep imports, TipTap, Markdown, `react`,
      `react-dom`, `@chakra-ui/react` and `@emotion/react`, and now ban all the new ones.
  - **The new overrides:**
    - `adapters/http/*.contract.test.ts` and `adapters/http/test/**`:
      - allow `@nanite/service-api`, `postgres`, `testcontainers`, `@testcontainers/postgresql` and
        `node:fs`;
      - still ban `hono`, `@hono/node-server`, `wouter`, deep imports, TipTap, Markdown, `react`,
        `@chakra-ui/react` and `@emotion/react`.
    - A plain `adapters/http/*.ts` file: bans the service, `postgres`, `testcontainers` and `hono`.
    - `services/api/src`:
      - bans `@nanite/lib`, `@nanite/lib/deep`, `@nanite/service-api`, `@nanite/use-cases`, every UI
        library, `testcontainers` and `@testcontainers/postgresql`;
      - allows `hono`, `@hono/node-server`, `postgres`, `node:fs` and `zod`.
    - `services/api/test`:
      - allows Testcontainers;
      - still bans `@nanite/*`, `@nanite/*/**`, `react`, `@chakra-ui/react` and `wouter`.
  - **Other rules:**
    - In a full lint, `node:fs`, `process.env` and `process.cwd()` raise no
      `noNodejsModules` / `noProcess*` diagnostic in `services/`.
    - `noNodejsModules` is off in contract tests.
    - The `use-cases-type-only.grit` plugin still fires in a contract test.
- **Definition of done item 5:** `red-5-lint-standalone.log` shows `lint/style/noRestrictedImports`
  with "a service is standalone…" for a planted `@nanite/lib` import in `services/api/src/api.ts`.
  `noUndeclaredDependencies` also fires there, which the log states. The matrix probe above
  reproduces the same diagnostic with only that rule enabled.
- **Red tests:** I reproduced breaks 1, 2 and 4 in a scratch copy:
  - 1: `expected false to be true`;
  - 2: `relation "notes" already exists`;
  - 4: Hono's text 404 fails `json()`.

  I also confirmed that the plan's break 3 stays green (should-fix 1). The files were restored, and
  `cmp` showed them identical.
- **Test database helpers, against the plan:**
  - `globalSetup`:
    - runs `docker info` first, with the exact message;
    - creates `template_nanite`;
    - migrates it and closes that client before `provide("databaseUrl")`.
  - `freshDatabase` creates `test_<hex>` from the template.
  - `emptyDatabase` creates one without a template.
  - Both close their admin client, and register `onTestFinished(() => sql.end())`.
  - Notices are silenced.
  - The teardown stops the container.
- **Docs, against the plan's Docs section:**
  - **ADR 0002:**
    - why a service is not an app;
    - standalone;
    - the contract test decides the routes;
    - both options and why each was rejected;
    - the Assistant from ADR 0001;
    - written in ADR 0001's format.
  - **ARCHITECTURE.md:**
    - the intro, the layers table, and the matrix row and column (with 🧪 for contract tests);
    - the layout and naming, and the third-party table;
    - a `### services` section with MAY / MUST / MUST NOT and Why;
    - the bans, exemptions and barrel under Enforcement.
  - **TESTING.md:** the "Services and contract tests" section, where these tests live, and Tooling.
  - **CODING_WORKFLOW.md:** the plan's wording, word for word, after the `code-check` paragraph.
  - **`services/api/AGENTS.md`:**
    - run `test:slow` in addition to `code-check` and save the evidence;
    - the tests run their own container;
    - add a missing route in the same change.
  - **GLOSSARY:** untouched.
- **Scope against the node's row in DAG.md:**
  - Every listed file is present.
  - The catalog has all 7 entries at the plan's versions.
  - Root `test:slow` exists, and there is no `dev:api`.
  - `services/api` has no `test` script.
  - The lockfile importer matches `package.json`.
  - There is no `compose.yaml`, notes route, `main.ts` or `config.ts` (they belong to `notes-routes`).
  - `apps/web` is unchanged: `git diff --stat main -- apps/web` printed nothing.
- **The other deviations are acceptable, and each keeps the later nodes possible:**
  - `PostgreSqlContainer` with the ParadeDB image;
  - the extra UI bans in services;
  - Testcontainers banned outside `test/`;
  - `pool: "forks"`;
  - `migrate` returning the names it applied;
  - no "decision 10" in the SQL comment.
- **HANDOFF.md:** it covers what the later nodes need:
  - where to mount the routes;
  - the `onnotice` for `main.ts`;
  - the helpers;
  - which dependencies to add;
  - for the contract test, that `noProcessGlobal` and `noProcessEnv` are still on.
- **MANUAL_TEST_STEPS.md:** each step can be run as written, and each **Expect** matches what I saw
  (4 passed; the Docker message; the scripts `check:types test:slow`; the planted diagnostic).
- **SUMMARY.md:** every claim has a matching log. It notes that `onError` is untested here, which is
  correct.

The scratch copy was deleted. The worktree is unchanged apart from this file.
