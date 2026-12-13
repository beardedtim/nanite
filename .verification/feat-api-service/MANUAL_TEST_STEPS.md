# Manual test steps: the API service, notes on Postgres, and the HTTP notes adapter

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-api-service/evidence.tar.xz -C .verification/feat-api-service`.

What changed: a new **services** layer (`services/<name>`) and its first member, the API service
(`services/api`, `@nanite/service-api`), which serves notes from Postgres (ParadeDB). A new
`createHttpNotesRepository` in `@nanite/adapters` implements the `NotesRepository` port against it, and
a contract test proves the two agree. `apps/web` is unchanged and still keeps notes in localStorage.

## Setup

Run every command from the repo root, on branch `feat/api-service`, with Docker running. Ports 8787
and 9999 must be free.

```sh
git checkout feat/api-service
pnpm install
docker image inspect paradedb/paradedb:0.28.0-pg18 > /dev/null || docker pull paradedb/paradedb:0.28.0-pg18
docker compose -f services/api/compose.yaml down -v   # a dev database with no notes and no migrations
```

Two terminals: **A** runs the API, **B** runs everything else.

## Steps

### The API, by hand

1. B: `docker compose -f services/api/compose.yaml up -d --wait`. A: `pnpm dev:api`.
   **Expect:** compose ends with `Container nanite-api-database-1 Healthy`. A prints
   `Applied migrations: 0001_notes.sql.` then `Listening on http://localhost:8787`.
   (recording: `api-by-hand.cast`)
2. B: put a note.

   ```sh
   curl -i -X PUT localhost:8787/notes/019b0a3e-6f1c-7a2b-8c3d-4e5f60718293 \
     -H 'content-type: application/json' \
     -d '{"id":"019b0a3e-6f1c-7a2b-8c3d-4e5f60718293","title":"Groceries","body":"- milk","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z","pinned":true}'
   ```

   **Expect:** `HTTP/1.1 204 No Content`, no body.
3. B: `curl localhost:8787/notes`
   **Expect:** exactly
   `[{"pinned":true,"id":"019b0a3e-6f1c-7a2b-8c3d-4e5f60718293","title":"Groceries","body":"- milk","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z"}]`:
   the note as sent, `"pinned":true` included (fields the API does not know come first).
4. B: the same PUT with `abc` as the ID in the path and the body:

   ```sh
   curl -i -X PUT localhost:8787/notes/abc \
     -H 'content-type: application/json' \
     -d '{"id":"abc","title":"Groceries","body":"- milk","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z","pinned":true}'
   ```

   **Expect:** `HTTP/1.1 400 Bad Request` and `{"error":"✖ Invalid UUID\n  → at id"}`.
5. B: a title holding a NUL character, which Postgres cannot store:

   ```sh
   curl -i -X PUT localhost:8787/notes/019b0a3e-6f1c-7a2b-8c3d-4e5f60718293 \
     -H 'content-type: application/json' \
     -d '{"id":"019b0a3e-6f1c-7a2b-8c3d-4e5f60718293","title":"a\u0000b","body":"","createdAt":"2026-12-01T09:00:00.000Z","updatedAt":"2026-12-01T09:00:00.000Z"}'
   ```

   **Expect:** `HTTP/1.1 400 Bad Request` and
   `{"error":"✖ Postgres cannot store a NUL character (U+0000)\n  → at title"}`; terminal A logs nothing.
6. B: `curl -i -X DELETE localhost:8787/notes/019b0a3e-6f1c-7a2b-8c3d-4e5f60718293` twice, then
   `curl -i localhost:8787/notes/019b0a3e-6f1c-7a2b-8c3d-4e5f60718293`.
   **Expect:** `204 No Content` both times, then `404 Not Found` with `{"error":"No such note."}`.
7. B: `curl -i localhost:8787/nowhere`
   **Expect:** `404 Not Found` and `{"error":"No such route."}`.
8. B: put the note again (step 2's command; `204`). A: press Ctrl-C, then run `pnpm dev:api` again.
   B: `curl localhost:8787/notes`.
   **Expect:** Ctrl-C prints `Stopping.`, then pnpm's `Command failed with signal "SIGINT"`. The
   restart prints `No migration applied.` and `Listening on http://localhost:8787`, and the list
   still holds the note, as in step 3.

### The HTTP adapter against the running API

9. B (the API from step 8 still running):
   `API_URL=http://localhost:8787 pnpm --dir services/api exec tsx "$PWD/.verification/feat-api-service/http-notes-contract/drive-adapter.mts"`
   **Expect:** exit 0, and in order: `save(note) -> undefined`; `get(id) ->` the note with
   `"title":"Groceries"` and `"pinned":true`; `list() holds it -> true`; `get('missing') -> undefined`;
   `save({ id: 'note-1' }) -> rejected: Note "note-1" cannot be saved:` with `✖ Invalid UUID` and
   `→ at id` (the API's 400); `save({ id: '' }) -> rejected: Note "" cannot be saved:` with
   `✖ Too small: …` (refused before any request); `delete(id) -> undefined`,
   `get(id) after delete -> undefined`, `delete(id) again -> undefined`.
10. A: Ctrl-C. B: `docker compose -f services/api/compose.yaml down -v`.
    **Expect:** `Container nanite-api-database-1 Removed`, `Volume nanite-api_database Removed`.

### Slow tests and the contract

11. B: `timeout 900 pnpm test:slow; echo "exit=$?"`
    **Expect:** `services/api test:slow: … Tests  23 passed (23)`, then
    `packages/adapters test:slow: … Tests  20 passed (20)`, and `exit=0`. No container from the run
    is left in `docker ps` a few seconds later. (recording: `slow-tests.cast`)
12. B: `DOCKER_HOST=unix:///nonexistent timeout 120 pnpm test:slow; echo "exit=$?"`
    **Expect:** within seconds,
    `Error: pnpm test:slow needs Docker running (the slow tests use a real ParadeDB database).`, no
    Testcontainers stack trace, and a non-zero exit.
13. B: remove the API's `DELETE /notes/:id` route, run the contract test, restore:
    `python3 .verification/feat-api-service/http-notes-contract/red.py red-1-delete-route-removed && grep -m1 "does not offer" .verification/feat-api-service/http-notes-contract/red-1-delete-route-removed.log && git status --short services/api`
    **Expect:** `red-1-delete-route-removed exit 1 restored identical`, then
    `Error: the client uses a route the API does not offer: DELETE /notes/019b0a3e-7000-7a2b-8c3d-4e5f60718294`,
    and `git status` prints nothing for `services/api`.
14. B: add an unused `GET /notes/:id/history` route, run the contract test, restore:
    `python3 .verification/feat-api-service/http-notes-contract/red.py red-2-unused-history-route && grep -m1 "history' \]" .verification/feat-api-service/http-notes-contract/red-2-unused-history-route.log && git status --short services/api`
    **Expect:** `red-2-unused-history-route exit 1 restored identical`, then
    `AssertionError: expected [ 'GET /notes/:id/history' ] to strictly equal []`, and nothing from
    `git status`.

### The fast check, layering, and what stayed put

15. B: `DOCKER_HOST=unix:///nonexistent timeout 600 pnpm code-check; echo "exit=$?"`
    **Expect:** `exit=0` with no Biome diagnostic, and no `|contract|` test in the output: code-check
    needs no Docker. (recording: `code-check-and-layering.cast`)
16. B: plant a forbidden import in the service, lint, remove it:

    ```sh
    printf 'import { cn } from "@nanite/lib";\nexport const planted = cn;\n' > services/api/src/planted.ts
    pnpm check:lint 2>&1 | grep -E "noRestrictedImports|a service is standalone"
    rm services/api/src/planted.ts
    ```

    **Expect:** `services/api/src/planted.ts:1:20 lint/style/noRestrictedImports …` and
    `× a service is standalone: it imports no @nanite/* package, not even lib. Copy what it needs.`
17. B: `git --no-pager diff --stat main -- apps/web`
    **Expect:** no output.
18. B: `ls services/api/AGENTS.md packages/adapters/AGENTS.md && grep -n "test:slow" services/api/AGENTS.md packages/adapters/AGENTS.md .docs/CODING_WORKFLOW.md`
    **Expect:** both files exist, and each of the three names `pnpm test:slow`.

## Not covered

- No app uses the HTTP adapter yet: `apps/web` stays on localStorage, so nothing changes in the
  browser. The adapter with a relative `baseUrl` (`/api`, behind a proxy) is untested.
- A JSON response that fails the note schema, and a non-JSON error body: the API never sends either.
- An unknown field nested thousands of levels deep still gets a 500 (in the plan's follow-ups).
- Node globals type-check in the browser packages on this branch (they do not on `main`); see the
  plan's follow-ups.
