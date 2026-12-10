# Red tests: http-notes-contract

Each break was applied by `red.py` (in this folder). It backs up the file, applies one change, runs
the whole contract file (`pnpm exec vitest run --project contract` in `packages/adapters`; the
"unused route" test needs every test before it), restores the backup and checks it with `cmp`. Each
log holds the diff of the break, the full test output, the `cmp` result and `git diff --stat` of the
file. Every restore was byte-identical (`cmp` exit 0), and `git diff --stat -- services/api/src/notes/routes.ts`
prints nothing after the route breaks. Re-run with
`python3 .verification/feat-api-service/http-notes-contract/red.py [name ...]`.

| # | Behaviour | Break | Test(s) that went red | Failure (excerpt) | Log |
| --- | --- | --- | --- | --- | --- |
| 1 | The contract names a route the client uses and the API does not offer (DoD 4) | `services/api/src/notes/routes.ts`: the `routes.delete("/:id", …)` route removed | suite: "deletes only the note with the given ID", "treats deleting an unknown ID as done" | `Error: the client uses a route the API does not offer: DELETE /notes/019b0a3e-7000-7a2b-8c3d-4e5f60718294` (and `… DELETE /notes/missing`) | `red-1-delete-route-removed.log` |
| 2 | The contract lists a route the API offers and no client uses (DoD 4) | `services/api/src/notes/routes.ts`: `routes.get("/:id/history", (context) => context.json([], ok))` added | "the API and its clients > offers no route that no client adapter uses" | `AssertionError: expected [ 'GET /notes/:id/history' ] to strictly equal []` | `red-2-unused-history-route.log` |
| 3 | `get` resolves `undefined` on a 404 | `http/httpNotesRepository.ts`: the `response.status === notFound` branch removed, so a 404 rejects | suite: "finds nothing for an unknown ID" (also "deletes only the note with the given ID") | `promise rejected "Error: GET /notes/missing failed with 404…" instead of resolving` | `red-3-get-rejects-on-404.log` |
| 4 | `save` checks the note with `noteToStore` before any request | `http/httpNotesRepository.ts`: `const valid = noteToStore(note);` → `const valid = note;` | suite: "refuses to save a note without an ID and keeps what was stored" | `expected [Function] to throw error matching /cannot be saved/u but got … "the client uses a route the API does not offer: PUT /notes/"` | `red-4-save-skips-noteToStore.log` |
| 5 | A 400 from the API rejects with `Note "<id>" cannot be saved:` and the API's reason | `http/httpNotesRepository.ts`: the `response.status === badRequest` branch removed | "httpNotesRepository > rejects a note the API refuses, with the API's reason" | `expected [Function] to throw error matching /^Note "note-1" cannot be saved:\n✖ I…/u but got 'PUT /notes/note-1 failed with 400: ✖ …'` | `red-5-400-not-a-refusal.log` |
| 6 | Any other status rejects with the status and the API's `error` text | `http/httpNotesRepository.ts`: `errorText` returns `response.statusText` only | "httpNotesRepository > rejects with the status and the API's error when the API fails" (also test 5) | `expected [Function] to throw error including 'GET /notes failed with 500: Something…' but got 'GET /notes failed with 500: '` | `red-6-unexpected-status-drops-error.log` |
| 8 | The IDs `.` and `..`: `get` finds nothing and `delete` is done, with no request (URL parsing would turn `/notes/.` into `/notes/`, and `/notes/..` into `/`, even as `%2E`: `probe-dot-segments.log`) | `http/httpNotesRepository.ts`: both `dotSegments.has(id)` early returns removed | "httpNotesRepository with the IDs . and .. > finds nothing for . and deletes it as done" (and for `..`) | `promise rejected … instead of resolving`, caused by `the client uses a route the API does not offer: GET /notes/` | `red-8-dot-ids-get-delete.log` |
| 9 | `save` refuses the IDs `.` and `..` with the shared message | `http/httpNotesRepository.ts`: `if (dotSegments.has(valid.id))` → `if (false)` | "… > refuses to save a note with the ID ." (and `..`) | `expected [Function] to throw error matching /cannot be saved/u but got 'the client uses a route the API does …'` | `red-9-dot-ids-save.log` |
| 10 | A 2xx body that is not JSON rejects with the adapter's message | `http/httpNotesRepository.ts`: the `try`/`catch` around `response.json()` in `read` removed | "httpNotesRepository when the API answers 200 with a body that is not JSON > rejects with its own message" | `expected [Function] to throw error including 'GET /notes sent what this app cannot …' but got 'Unexpected token \'<\', "<html>" is n…'` | `red-10-non-json-body.log` |
| 7 | Probe of the contract test's own guard: a 500 (a logged failure) fails the test even when the client's rejection was expected | `http/httpNotesRepository.contract.test.ts`: the 500 test's recording `log` swapped for `failingOnLog()` (and its `logged` assertion relaxed to `[]`) | "httpNotesRepository > rejects with the status and the API's error when the API fails" | `Error: the API logged 1 failure(s)` with `cause` `write CONNECTION_ENDED localhost:…` | `red-7-failing-on-log.log` |

Breaks 1–4 are the plan's (Step 4). Breaks 5–7 guard the two tests this node added beside the shared
suite, and the `failingOnLog` guard. Breaks 8–10 come from review round 1.

With the fix, requests for `.` and `..` never reach the route recorder: none is sent. Without it
(break 8), the recorder sees `GET /notes/` (and `/` for `..`), matches no offered route, and names the
request, so the test fails loudly instead of passing on a "No such route." 404.

## Not a red test: the browser tsconfig probe

`probe-no-node-globals.log`: appending `export const probe = process.env["X"];` to
`packages/adapters/system/clock.ts` still type-checks under `tsconfig.json` (exit 0). Node's types
reach the browser config through vitest's and vite's own `.d.ts` files (`tsc --explainFiles`: "Type
library referenced via 'node' from file '…/vite/dist/node/index.d.ts'"), not through this package's
config (which sets `"types": []`). This is new on `feat/api-service`, but not from this node. The
round-1 reviewer probed clean checkouts: on `main`, `process` fails to type-check in
`packages/adapters` and `packages/use-cases` (TS2591), and on `feat/api-service` before this node it
type-checks. `services-layer` added `@types/node` to the workspace, so pnpm now resolves vite's
optional `@types/node` peer, and vite's `/// <reference types="node" />` reaches every package that
type-checks a file importing `vitest`. See SUMMARY.md, Deviations.
