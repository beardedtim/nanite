# Orchestrator verification: `services-layer`

Reviews: `REVIEW-1.md` (CHANGES REQUESTED: the working-directory migrate test missed the plan's
break; three nits), `REVIEW-2.md` (APPROVE). All four round-1 findings were fixed. The round-2 nit
(ARCHITECTURE.md allows Testcontainers in `services/<name>/test/**`, Biome exempts only
`services/api/test/**`) is moved to the plan's follow-ups: it matters only once a second service
exists.

## Manual steps (run by the orchestrator, exactly as written; output in `orchestrator/`)

1. `timeout 900 pnpm test:slow` — **PASS**. `Tests  4 passed (4)`, `exit=0`; no Testcontainers
   container listed by `docker ps` afterwards. (`orchestrator/step1-test-slow.log`)
2. `DOCKER_HOST=unix:///nonexistent timeout 120 pnpm test:slow` — **PASS**. In 0.65 s:
   `Error: pnpm test:slow needs Docker running (the slow tests use a real ParadeDB database).`, no
   line mentioning Testcontainers, `exit=1`. (`orchestrator/step2-no-docker.log`)
3. `node -p "…scripts…"` — **PASS**. `check:types test:slow`.
4. Planted `@nanite/lib` import — **PASS**. `services/api/src/planted.ts:1:20
   lint/style/noRestrictedImports` and `× a service is standalone: it imports no @nanite/* package,
   not even lib. Copy what it needs.` (`orchestrator/manual-steps-1-5.log`)
5. `plants.sh` (read before running) — **PASS**. Exactly the 7 expected files listed; `planted3`,
   `planted6`, `planted7` not listed; no `planted` file left in `git status`.
6. `DOCKER_HOST=unix:///nonexistent timeout 600 pnpm code-check` — **PASS**. `exit=0`, no
   diagnostics; baseline test counts. (`orchestrator/step6-code-check-no-docker.log`)
7. Docs — **PASS**. ADR 0002, ARCHITECTURE.md, TESTING.md, CODING_WORKFLOW.md (the plan's wording)
   and `services/api/AGENTS.md` say a service is standalone and when `pnpm test:slow` is needed.

The exit codes in `manual-steps-1-5.log` read empty because the shell is zsh (`PIPESTATUS` unset);
steps 1, 2 and 6 were re-run unpiped for their exit codes.

## Diff

Read in full against the node's base: the docs, workspace and catalog, root `test:slow`, the Biome
matrix (each existing `noRestrictedImports` override keeps its old bans and adds the new ones; the
contract-test override sits after the adapters override, so it wins for those files), and the
`services/api` package. No `apps/web` change.

## Own break

Removed the `insert into schema_migrations` line from `migrate.ts`. "applies nothing the second
time" failed with `PostgresError: relation "notes" already exists` (1 failed, 3 passed).
`orchestrator/red-orchestrator.log`. Restored from a backup; `cmp` byte-identical.
