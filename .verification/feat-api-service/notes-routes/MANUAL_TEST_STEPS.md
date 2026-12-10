# Manual test steps: the API serves notes

Run every command from the root of the checkout that holds this node's commit, with Docker running.
The API runs on port **5202** here (the plan's 8787 is the default when `PORT` is unset). Use two
terminals: terminal A runs the API, terminal B runs the `curl` commands.

## Setup

```sh
pnpm install
docker image inspect paradedb/paradedb:0.28.0-pg18 > /dev/null || docker pull paradedb/paradedb:0.28.0-pg18
```

For a database with no notes and no migrations, start from a new volume:
`docker compose -f services/api/compose.yaml down -v` (this deletes the `nanite-api_database`
volume, which holds only this dev database).

## Steps

1. Terminal B: `docker compose -f services/api/compose.yaml up -d --wait`, then terminal A:
   `PORT=5202 pnpm dev:api`.
   **Expect:** `docker compose` ends with `Container nanite-api-database-1 Healthy`. Terminal A prints
   `Applied migrations: 0001_notes.sql.` then `Listening on http://localhost:5202`. On a database that
   already has the table, the first line is `No migration applied.` instead.
   (log: `manual-run.log` "step 1", `dev-api-1.log`)
2. Terminal B: put a note.

   ```sh
   curl -i -X PUT localhost:5202/notes/019b0a3e-6f1c-7a2b-8c3d-4e5f60718293 \
     -H 'content-type: application/json' \
     -d '{"id":"019b0a3e-6f1c-7a2b-8c3d-4e5f60718293","title":"Groceries","body":"- milk","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z","pinned":true}'
   ```

   **Expect:** `HTTP/1.1 204 No Content` and no body.
3. `curl localhost:5202/notes`
   **Expect:** a list holding that one note with the same fields and values as sent, `"pinned":true`
   included:
   `[{"pinned":true,"id":"019b0a3e-6f1c-7a2b-8c3d-4e5f60718293","title":"Groceries","body":"- milk","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z"}]`.
   The fields the API does not know come first; JSON key order carries no meaning.
4. The same PUT with `abc` as the ID, in both the path and the body:

   ```sh
   curl -i -X PUT localhost:5202/notes/abc \
     -H 'content-type: application/json' \
     -d '{"id":"abc","title":"Groceries","body":"- milk","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z","pinned":true}'
   ```

   **Expect:** `HTTP/1.1 400 Bad Request` and the body `{"error":"✖ Invalid UUID\n  → at id"}`.
5. `curl -i -X DELETE localhost:5202/notes/019b0a3e-6f1c-7a2b-8c3d-4e5f60718293`, twice, then
   `curl -i localhost:5202/notes/019b0a3e-6f1c-7a2b-8c3d-4e5f60718293`.
   **Expect:** `HTTP/1.1 204 No Content` for both deletes, then `HTTP/1.1 404 Not Found` with
   `{"error":"No such note."}`.
6. `curl -i localhost:5202/nowhere`
   **Expect:** `HTTP/1.1 404 Not Found` and `{"error":"No such route."}`.
7. Put the note again (the command in step 2; expect `204`). In terminal A press Ctrl-C, then run
   `PORT=5202 pnpm dev:api` again. In terminal B: `curl localhost:5202/notes`.
   **Expect:** Ctrl-C prints `Stopping.` (the API closes its server and database pool), then pnpm
   prints `Command failed with signal "SIGINT"`, which is how pnpm reports Ctrl-C. The restarted API prints `No migration applied.` and
   `Listening on http://localhost:5202`, and the list still holds the note from step 3.
   (logs: `dev-api-2.log`, `manual-run.log` "step 7")
8. Ctrl-C in terminal A, then `docker compose -f services/api/compose.yaml down`.
   **Expect:** `Container nanite-api-database-1 Removed` and `Network nanite-api_default Removed`;
   `curl localhost:5202/notes` now fails to connect. The volume stays, so the note is still there next
   time (add `-v` to delete it).

## Optional checks

- Graceful stop on SIGTERM, without `tsx watch`: `cd services/api && PORT=5202 pnpm start`, then
  `kill -TERM <pid of the tsx process>` from another terminal.
  **Expect:** `Stopping.` is printed and the process exits by itself within a few seconds (the server
  and the database pool are closed). (log: `start-sigterm.log`)
- Bad config: `PORT=abc pnpm --filter @nanite/service-api start`.
  **Expect:** it exits with `Error: The environment is not a valid config:` and
  `✖ PORT must be a port number (1–65535).`
- The automated tests: `timeout 900 pnpm test:slow`.
  **Expect:** `services/api test:slow:       Tests  23 passed (23)` and exit 0. (log: `test-slow.log`)

## Not covered

- The 400s for bodies Postgres cannot store (NUL characters, lone surrogates, year 0000, a field named
  `__proto__`) are covered by `test/unstorable-notes.test.ts`, not by a manual step. To see one:
  `curl -i -X PUT localhost:5202/notes/019b0a3e-6f1c-7a2b-8c3d-4e5f60718293 -H 'content-type: application/json' -d '{"id":"019b0a3e-6f1c-7a2b-8c3d-4e5f60718293","title":"a\u0000b","body":"","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z"}'`
  should answer `400` with `{"error":"✖ Postgres cannot store a NUL character (U+0000)\n  → at title"}`
  (not run by hand in this node; the test asserts the same body).
- No client talks to these routes yet; `http-notes-contract` adds the client adapter and the contract
  test.
