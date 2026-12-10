# Orchestrator verification: `notes-routes`

Reviews: `REVIEW-1.md` (CHANGES REQUESTED: a body Postgres cannot store got a 500; five nits),
`REVIEW-2.md` (APPROVE). All round-1 findings were fixed. Round-2 nit 1 (an unknown field nested
~5000 deep overflows zod's recursion and gets a 500) is moved to the plan's follow-ups. Round-2 nit 2
(the "Not covered" curl was not run) is settled below: the orchestrator ran it.

## Manual steps (run by the orchestrator on port 5202, fresh volume; `orchestrator/manual-steps.log`)

1. `up -d --wait`, `PORT=5202 pnpm dev:api` — **PASS**. `Container nanite-api-database-1 Healthy`;
   `Applied migrations: 0001_notes.sql.`; `Listening on http://localhost:5202`.
2. PUT the note — **PASS**. `HTTP/1.1 204 No Content`.
3. `curl localhost:5202/notes` — **PASS**. The literal list in the Expect, `"pinned":true` first.
4. PUT with `abc` — **PASS**. `HTTP/1.1 400 Bad Request`, `{"error":"✖ Invalid UUID\n  → at id"}`.
5. DELETE twice, then GET — **PASS**. 204, 204, then 404 `{"error":"No such note."}`.
6. `curl -i localhost:5202/nowhere` — **PASS**. 404 `{"error":"No such route."}`.
7. Put again, Ctrl-C, restart, list — **PASS**. Restart printed `No migration applied.` and
   `Listening on …`, and the list still held the note. The first run sent SIGINT to a `setsid` process
   group with no terminal: pnpm printed `Command failed with signal "SIGINT"`, but `Stopping.` was not
   in the log. Re-run in a real pseudo-terminal that stays open after pnpm exits (as an interactive
   shell does; `orchestrator/step7-ctrl-c-pty.log`): `^CStopping.`, then pnpm's SIGINT lines. No
   `src/main.ts` process was left afterwards.
8. Ctrl-C, `down` — **PASS**. `Container … Removed`, `Network nanite-api_default Removed`; the curl
   afterwards fails to connect (exit 7).

"Not covered" NUL curl, run as written — 400 with
`{"error":"✖ Postgres cannot store a NUL character (U+0000)\n  → at title"}`, as stated.

The dev database and its volume were removed afterwards (`down -v`).

## Diff

Read against `feat/api-service`: `notes/{wire,routes,store}.ts`, `main.ts`, `config.ts`,
`compose.yaml`, the tests and helpers, the `dev`/`start` scripts and dependencies, root `dev:api`, and
the lockfile. Every query is a parameterised tagged template; IDs reach SQL only after `z.uuid()`
(GET/DELETE) or the v7 schema plus path match (PUT). `apps/web` and `packages/` unchanged.

## Own break

Dropped `unknown_fields = excluded.unknown_fields` from the upsert in `store.ts`. "replaces a note put
again under the same ID" failed (1 failed, 22 passed). `orchestrator/red-orchestrator.log`. Restored;
`cmp` byte-identical.

## Check commands

- `timeout 600 pnpm code-check`: exit 0 (`orchestrator-code-check.log`), baseline counts.
- `timeout 900 pnpm test:slow`: exit 0, `services/api` 23 passed (`orchestrator-test-slow.log`).
