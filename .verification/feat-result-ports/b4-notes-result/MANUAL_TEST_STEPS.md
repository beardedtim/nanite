# Manual test steps: NotesRepository returns a Result (node b4-notes-result)

For someone with no other context. Run everything from the worktree root,
`/home/mothew/Projects/nanite/.worktrees/b4-notes-result` (or the branch it merged into). The
evidence folder is `.verification/feat-result-ports/b4-notes-result/` (called `$E` below).

## Setup

1. `pnpm install --frozen-lockfile`
2. Docker running (the slow tests start their own Postgres container; Keycloak is **not** needed:
   notes work signed out).
3. Port **5205** free: `ss -ltn | grep 5205` prints nothing.
4. First run on a machine only: `pnpm --filter @nanite/app-web exec playwright install chromium`.
5. `E=.verification/feat-result-ports/b4-notes-result`

## Steps

### Checks

1. `timeout 900 pnpm code-check; echo exit=$?`
   **Expect:** no diagnostics, `exit=0`; tests: lib 6, components 34, use-cases 239, adapters 130,
   widgets 41, features 71, app-web 46. (log: `code-check.log`; baseline before the change:
   `baseline-code-check.log`, use-cases 235, adapters 128, app-web 46)
2. `timeout 600 pnpm test:slow; echo exit=$?`
   **Expect:** services/api 47 passed, packages/adapters (contract) 23 passed, `exit=0`.
   (log: `test-slow.log`; baseline 47 and 20 in `baseline-test-slow.log`)

### Ports report failures as values

3. `(cd packages/adapters && timeout 300 npx vitest run --project browser storage memory/inMemoryNotes -t "unavailable|unreadable|refuses|rejects instead")`
   **Expect:** all pass, including `reports every call as unavailable when storage is blocked`,
   `reports getting it as unreadable, naming its key` (×4), `refuses to save a note … and keeps
   what was stored`, `rejects instead of reporting an outage when its own code fails` and
   `rejects instead of reporting an outage when a note cannot be written as JSON` (17 passed).
4. `grep -n "rejects.toThrow\|rejects\.toThrow" packages/adapters/shared/notesRepositorySuite.ts packages/adapters/http/httpNotesRepository.contract.test.ts`
   **Expect:** exactly one line,
   `packages/adapters/http/httpNotesRepository.contract.test.ts:193:    await expect(notes.save(unserialisable)).rejects.toThrow(TypeError);`.
   That is the bug-path test: a note JSON cannot hold (a `BigInt` extra field) breaks our own
   serialisation, so `save` must reject rather than return `unavailable`. No expected failure
   uses `rejects.toThrow`: the shared suite and the contract test check those as `err` by `kind`.
5. `grep -n '"refused"' .docs/ARCHITECTURE.md`
   **Expect:** no output; the "Ports and failures" example reads
   `{ kind: "rejected"; reason: string }`.

### The contract test still names a route the API does not offer

6. In `services/api/src/notes/routes.ts`, delete the whole `routes.delete("/:id", async (context) => { … });`
   block (7 lines, just above `return routes;`). Then run
   `(cd packages/adapters && timeout 600 pnpm test:slow); echo exit=$?`
   **Expect:** `exit=1`, `2 failed | 21 passed (23)`: `deletes only the note with the given ID` and `treats
   deleting an unknown ID as done`, each with
   `Error: the client uses a route the API does not offer: DELETE /notes/…` raised from the
   `onTestFinished` hook in `httpNotesRepository.contract.test.ts`. (log: `missing-route-proof.log`, recorded before
   review round 1 added two contract tests, so it reads `2 failed | 19 passed (21)`)
   Then `git checkout services/api/src/notes/routes.ts` and check `git status --short services`
   prints nothing.

### The real web app with localStorage blocked (http://localhost:5205)

7. Start the dev server in its own process group and wait for it:
   `setsid pnpm --filter @nanite/app-web exec vite --port 5205 --strictPort > /tmp/dev-5205.log 2>&1 < /dev/null & PID=$!; timeout 60 bash -c "until curl -s -o /dev/null http://localhost:5205/; do sleep 1; done" && echo up`
   **Expect:** `up`.
8. Run the scripted flow, from the worktree root. While the cookie `block-local-storage=1` is
   set, it makes every `Storage` call on `window.localStorage` throw a `SecurityError`, as when the
   browser blocks site data; sessionStorage is untouched. It writes its screenshots and video into
   this worktree's `$E` (set `EVIDENCE=<absolute dir>` to write elsewhere):
   `(cd apps/web && PORT=5205 timeout 120 node --input-type=module < ../../$E/blocked-storage.mjs)`
   **Expect**, in this order (log: `blocked-storage.log`; video: `blocked-storage.webm`):
   - `blocked: alert reads "Could not load your notes."` and
     `blocked: localStorage throws SecurityError` — the Notes page shows a red alert
     "Could not load your notes.", with the header navigation and **New note** still there
     (`01-blocked-could-not-load.png`).
   - `blocked, after New note: url /notes` and the same alert — clicking **New note** while blocked
     loads again first, fails the same way, and opens nothing (`02-blocked-new-note-refused.png`).
   - `unblocked: alerts shown 0`, `unblocked: editor status "Saved"`,
     `unblocked: titles in localStorage ["Saved after unblocking"]` — with the block lifted, a new
     note titled "Saved after unblocking" shows **Saved** and is in localStorage
     (`03-unblocked-note-saved.png`).
   - `unblocked: after reload the list shows 'Saved after unblocking'`
     (`04-unblocked-reloaded.png`).
   - `page errors: []` and `ALL OK`: no uncaught error reached the page at any point.
9. By hand: open http://localhost:5205/notes in a browser (localStorage not blocked), click
   **New note**, type a title, wait a second, then reload.
   **Expect:** **Saved** under the editor, no red alert, and the note still in the list after the
   reload.
10. Stop the dev server: `kill -- -$PID`, then `curl -s -o /dev/null http://localhost:5205/ || echo stopped`.
    **Expect:** `stopped`.

## Not covered

- The HTTP adapter in the running app: the app runs on `createLocalStorageNotesRepository()`, so
  `httpNotesRepository` is covered only by the contract test (steps 2 and 6).
- A full localStorage quota (`QuotaExceededError`) in a real browser. It takes the same path as a
  blocked `Storage` call (`fromStorage` → `unavailable`), shown only for the blocked case.
- Blocking site data through the browser's own settings, rather than the init script: not tried.
- The blocked-storage message in the real app was the same before this change (the old use-case
  `try/catch` showed it too); step 8 shows the new path keeps it and that nothing crashes, not that
  it changed.
- The `biome-ignore` comments for the two construction-time throws that stay (empty prefix, invalid
  seed): they land with the lint in node b7.
