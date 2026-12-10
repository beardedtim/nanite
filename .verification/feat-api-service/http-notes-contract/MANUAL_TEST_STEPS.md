# Manual test steps: the HTTP notes adapter and the API contract

Run every command from the root of the checkout that holds this node's commit, with Docker running.
The API runs on port **5203** here (the plan's 8787 is the default when `PORT` is unset). Steps 3–4
use two terminals: terminal A runs the API, terminal B runs the commands.

## Setup

```sh
pnpm install
docker image inspect paradedb/paradedb:0.28.0-pg18 > /dev/null || docker pull paradedb/paradedb:0.28.0-pg18
```

## Steps

1. `pnpm --filter @nanite/adapters exec vitest run --project contract --reporter=verbose`
   **Expect:** exit 0 and `Tests  20 passed (20)`. The lines are tagged `|contract|` and include
   `httpNotesRepository (NotesRepository) > …` (the 12 shared suite tests),
   `httpNotesRepository > rejects a note the API refuses, with the API's reason`,
   `httpNotesRepository > rejects with the status and the API's error when the API fails`,
   `httpNotesRepository with the IDs . and .. > …` (4 tests),
   `httpNotesRepository when the API answers 200 with a body that is not JSON > rejects with its own message`,
   and last `the API and its clients > offers no route that no client adapter uses`.
   (log: `test-slow.log`, `repeat-runs.log`)
2. `pnpm --filter @nanite/adapters exec vitest run --project browser --reporter=verbose 2>&1 | grep -E "in-memory|localStorage \(|Tests "`
   **Expect:** every `in-memory (NotesRepository)` and `localStorage (NotesRepository)` line is
   tagged `|browser (chromium)|` and ticked, and the last line is `Tests  67 passed (67)`.
   (log: `code-check.log`, `packages/adapters test:` lines)
3. Terminal B: `docker compose -f services/api/compose.yaml up -d --wait`. Terminal A:
   `PORT=5203 pnpm dev:api`.
   **Expect:** compose ends with `Container nanite-api-database-1 Healthy`; terminal A prints
   `Listening on http://localhost:5203` (after `Applied migrations: 0001_notes.sql.` or
   `No migration applied.`). (log: `manual-run.log`, `dev-api.log`)
4. Terminal B:
   `pnpm --dir services/api exec tsx "$PWD/.verification/feat-api-service/http-notes-contract/drive-adapter.mts"`
   (the script drives `createHttpNotesRepository` from `@nanite/adapters`' entry against
   `http://localhost:5203`).
   **Expect:** exit 0 and, in order:
   - `save(note) -> undefined`;
   - `get(id) ->` the note with `"title":"Groceries"` and `"pinned":true`;
   - `list() holds it -> true`;
   - `get('missing') -> undefined`;
   - `save({ id: 'note-1' }) -> rejected: Note "note-1" cannot be saved:` then `✖ Invalid UUID` and
     `→ at id` (the API's 400);
   - `save({ id: '' }) -> rejected: Note "" cannot be saved:` then `✖ Too small: …` (refused before
     any request);
   - `delete(id) -> undefined`, `get(id) after delete -> undefined`, `delete(id) again -> undefined`.
   (log: `manual-run.log`)
5. Stop terminal A (Ctrl-C), then run step 4's command again.
   **Expect:** after the `API: …; new ID: …` line, every result line ends `-> rejected: fetch failed`,
   except `save({ id: '' })`, which still prints `-> rejected: Note "" cannot be saved:` and
   `✖ Too small: expected string to have >=1 characters`: the note is refused before any request.
   (log: `manual-run.log`, "Step 5")
6. `docker compose -f services/api/compose.yaml down -v`
   **Expect:** `Container nanite-api-database-1 Removed` and `Volume nanite-api_database Removed`.
7. Remove the API's `DELETE /notes/:id` route and run the contract test, then restore it:
   `python3 .verification/feat-api-service/http-notes-contract/red.py red-1-delete-route-removed && grep -m1 "does not offer" .verification/feat-api-service/http-notes-contract/red-1-delete-route-removed.log && git diff --stat -- services/api`
   **Expect:** `red-1-delete-route-removed exit 1 restored identical`, then
   `Error: the client uses a route the API does not offer: DELETE /notes/019b0a3e-7000-7a2b-8c3d-4e5f60718294`,
   and `git diff --stat` prints nothing.
8. Add an unused `GET /notes/:id/history` route to the API and run the contract test, then restore:
   `python3 .verification/feat-api-service/http-notes-contract/red.py red-2-unused-history-route && grep -m1 "history' \]" .verification/feat-api-service/http-notes-contract/red-2-unused-history-route.log && git diff --stat -- services/api`
   **Expect:** `red-2-unused-history-route exit 1 restored identical`, then
   `AssertionError: expected [ 'GET /notes/:id/history' ] to strictly equal []`, and `git diff --stat`
   prints nothing.
9. `timeout 900 pnpm test:slow; echo "exit=$?"`
   **Expect:** `services/api test:slow:` ends with `Tests  23 passed (23)`, then
   `packages/adapters test:slow:` ends with `Tests  20 passed (20)`, and `exit=0`.
   (log: `test-slow.log`)
10. `DOCKER_HOST=unix:///nonexistent timeout 120 pnpm test:slow; echo "exit=$?"`
    **Expect:** within seconds,
    `Error: pnpm test:slow needs Docker running (the slow tests use a real ParadeDB database).` and a
    non-zero exit, with no Testcontainers stack trace. (log: `test-slow-no-docker.log`)
11. `DOCKER_HOST=unix:///nonexistent timeout 600 pnpm code-check; echo "exit=$?"`
    **Expect:** `exit=0`, and the output shows `tsc --noEmit -p tsconfig.node.json` for
    `packages/adapters` but no `|contract|` test run. (log: `code-check-no-docker.log`)
12. `git diff --stat main -- apps/web`
    **Expect:** no output.

## Not covered

- The adapter in a browser against a real API (no app uses it yet; `apps/web` stays on localStorage).
- A JSON response body that fails the note schema (the API never sends one), and a non-JSON error
  body (falls back to the status text, which Hono's in-process responses leave empty). A 200 with a
  non-JSON body is covered by a contract test with a stub `fetch`.
- `baseUrl` values other than an origin (such as `/api`); the 500 test uses a trailing slash.
