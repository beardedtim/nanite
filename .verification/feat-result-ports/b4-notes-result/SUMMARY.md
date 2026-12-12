# Summary: b4-notes-result

Saved by the orchestrator from the implementer's report (the implementer's harness refused to
write this file).

`NotesRepository` returns `Promise<Result<…, NotesStorageError>>`; adapters, shared suite,
contract test, use-case fakes, use-cases and app fixtures follow.

## Files changed (23)

- Port: `packages/use-cases/notes/ports.ts` (`NotesStorageError`: `unavailable` / `rejected` /
  `unreadable`); `packages/use-cases/index.ts` (one line, exports `NotesStorageError`).
- Use-cases: `loadNotes.ts`, `createNote.ts`, `updateNote.ts`, `deleteNote.ts`: no `try/catch`
  around port calls; `if (!result.ok)` yields the same messages as before (D4).
- Use-case fakes and tests: `testPorts.ts` (`failing` returns `err`; new
  `throwingNotesRepository`), `createNote.test.ts`, `updateNote.test.ts`, `neverThrows.test.ts`.
- Adapters: `shared/storedNote.ts`, `shared/notesRepositorySuite.ts`,
  `memory/inMemoryNotesRepository.ts` (+ test), `storage/localStorageNotesRepository.ts` (+ test),
  `http/httpNotesRepository.ts`, `http/httpNotesRepository.contract.test.ts`.
- App test support: `apps/web/test/notesFixtures.ts`, `managing-notes.test.tsx`,
  `moving-on-from-notes.test.tsx`, `recovering-from-storage-errors.test.tsx`.
- Docs: `.docs/ARCHITECTURE.md` example `refused` → `rejected` (R3).

## Test counts

| Package | Before | After |
| --- | --- | --- |
| use-cases | 235 | 239 |
| adapters (browser) | 128 | 130 |
| app-web | 46 | 46 |
| test:slow services/api | 47 | 47 |
| test:slow adapters contract | 20 | 23 |

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| code-check exit 0, run last | `code-check.log` |
| counts | `baseline-code-check.log` vs `code-check.log` |
| test:slow 47 + 23, exit 0 | `test-slow.log` |
| every new or tightened test red once, restored byte-identical (23 bugs in round 0, 3 more for review round 1) | `red-tests.md`, `red/` |
| missing-route check still names the route | `missing-route-proof.log` |
| real app blocked shows "Could not load your notes.", unblocked saves | `blocked-storage.log`, `01`–`04-*.png`, `blocked-storage.webm` |
| notes app tests pass 3 runs in a row | `repeat-runs.log` |

## Deviations

1. The app helper is `okValue`, not `valueOf` (Biome `noShadowRestrictedNames`); the shared suite
   exports one of the same name and shape. Both throw on `err`.
2. `rejected.reason` is the reason alone (zod's prettified text, the API's 400 text, or the
   `.`/`..` message); the old `Note "<id>" cannot be saved:` header is gone. The in-memory
   invalid-seed throw keeps its full message.
3. localStorage `unreadable.detail` names the key and why (`Stored note "nanite:notes:a" is not
   valid JSON.`); the plan says the key only.
4. `noteToStore` returns `Result<Note, NoteRejected>`, `NoteRejected = Extract<NotesStorageError,
   { kind: "rejected" }>`.
5. `recording()` answers a missing route with a 404, records it, and fails in `onTestFinished`.
6. One extra localStorage test: "rejects instead of reporting an outage when its own code fails"
   (guards 4.5's "only Storage calls are caught").
7. HTTP send-rejection detail: `<METHOD> <path> could not be sent: <Name>: <message>`.
8. Review round 1:
   - Both adapters now serialise outside the catch, so a note JSON cannot hold (such as a
     `BigInt` extra field) makes `save` reject (a bug) instead of returning `unavailable`.
     - localStorage: `JSON.stringify(entry)` runs before `fromStorage`.
     - HTTP: `request()` builds its `init` before the `try`, which now wraps only `send`.
   - HTTP `read()` reads `response.text()` and then runs `JSON.parse`. A body that fails while it
     is being read is `unavailable` (`GET <path> could not be read: <Name>: <message>`); a body
     that is not JSON is still `unreadable`.
   - New tests:
     - localStorage: "rejects instead of reporting an outage when a note cannot be written as
       JSON".
     - Contract: the same title for the HTTP adapter, and "reports a body that fails while it is
       read as unavailable".
   - Red runs r17–r19 are in `red-tests.md`.
   - The doc comments in `createNote.ts` and `updateNote.ts` are rewrapped to 80 columns.

## Unverified

- Blocking site data through the browser's own settings (the run uses an init script).
- A real `QuotaExceededError` (same catch path as the blocked case).
- Manual step 9 by hand (scripted step 8 covers the same path).
- "Could not load your notes." showed before this change too; the app run shows it is kept and
  nothing crashes. Tests r1 and r1b show it now comes from the `err`.
