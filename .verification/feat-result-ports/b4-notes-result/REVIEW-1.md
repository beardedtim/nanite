# Review 1: b4-notes-result

VERDICT: CHANGES REQUESTED

Reviewed the uncommitted changes in `.worktrees/b4-notes-result` against
`git merge-base HEAD feat/result-ports` (`ed31eea`): 23 files. Judged against plan Step 4 (4.1–4.13),
D1, R3, D4, D5, "The code Part B changes", ARCHITECTURE "Ports and failures" and the adapters'
MUST/MUST NOT, TESTING "Failures at a port", and `packages/adapters/AGENTS.md`.

## Findings

### should-fix

1. **`packages/adapters/storage/localStorageNotesRepository.ts:180` (in `save`):
   `JSON.stringify(entry)` runs inside `fromStorage`, so a throw from our own serialisation reads
   as an outage.** Step 4.5 says to catch only around the `Storage` calls and not to wrap our own
   code: "A `TypeError` there is a bug, and has to reach the safety net rather than read as an
   outage." `storedNoteSchema` is a `looseObject`, so it lets through extra fields that
   `JSON.stringify` cannot serialise.
   - **Probe** (a scratch copy, browser project):
     `save({ ...aNote({ id: "a" }), extra: 1n })` resolved
     `{"ok":false,"error":{"kind":"unavailable","detail":"TypeError: Do not know how to serialize a BigInt"}}`.
     It should reject.
   - **Effect:** the User sees "Could not save the note." (a storage outage) instead of
     `unexpectedNotesFailure`. A circular reference in an extra field fails the same way.
   - **Fix:** build the string before `fromStorage`, for example
     `const text = JSON.stringify(entry); return fromStorage((current) => { current.setItem(key, text); });`.
     Add a test next to "rejects instead of reporting an outage when its own code fails", such as
     saving a note with a `BigInt` extra field and expecting `rejects.toThrow(TypeError)`.

2. **`packages/adapters/http/httpNotesRepository.ts:111-125` (`request`): the same problem.
   `JSON.stringify(body)` is inside the `try` that turns a rejection into `unavailable`.** Step 4.6
   says to wrap `send(...)`, not our own code.
   - **Probe:** the same note with a `BigInt` extra resolved
     `{"kind":"unavailable","detail":"PUT /notes/a could not be sent: TypeError: Do not know how to serialize a BigInt"}`.
   - **Fix:** build the `init` (and its `JSON.stringify`) before the `try`, and keep only
     `await send(...)` inside it. If you want, add a contract case like the localStorage one.

### nit

3. **`packages/adapters/http/httpNotesRepository.ts:53-61` (`read`): a body that fails while it
   is being read is reported as `unreadable` ("the body is not JSON").** It is really an
   `unavailable` network failure.
   - **Probe:** a 200 whose body stream errors with `TypeError("network error")` gave
     `{"kind":"unreadable","detail":"GET /notes sent what this app cannot read as notes: the body is not JSON."}`.
   - **Effect:** the User sees the same message either way (D4), so only `kind` and the log text
     are wrong. To fix, read `response.text()` (a rejection there is `unavailable`), then
     `JSON.parse` it (a failure there is `unreadable`).
4. **Long comment lines.** `packages/use-cases/notes/createNote.ts:36` and `updateNote.ts:71` run
   past 80 columns after the edit, unlike the comments around them. Rewrap them.

## Checked and sound

- **Port (4.1):** `NotesStorageError` matches D1 and R3 (`unavailable` / `rejected` / `unreadable`),
  each method returns `Promise<Result<…>>`, and the doc says a rejection means a bug. It is exported
  from `index.ts`, and ARCHITECTURE's example now reads `rejected`.
  `git grep '"refused"' .docs packages` finds nothing.
- **Use-cases (4.9):** `loadNotes`, `createNote`, `updateNote` and `deleteNote` have no `try/catch`
  left. Each branches on `.ok` and yields the old messages (D4). The only `try` left in
  `notes/` (outside tests) is `reportingFailures.ts`, which is the safety net.
- **Fakes (4.8, 4.10):** `failing` returns `err(unavailable)`. `throwingNotesRepository` throws from
  every method. `neverThrows` has a throwing-repository row per use-case, and the `updateNote` row
  now expects `unexpectedNotesFailure`. The clock and ID bug-path tests changed as D4 allows.
- **Shared suite (4.2):** every call is checked for `ok` (through `toStrictEqual(ok(...))` or
  `okValue`). The bad save is `toMatchObject({ ok: false, error: { kind: "rejected" } })`, and the
  store is unchanged. No `rejects.toThrow` is left in the suite or the contract test.
- **`noteToStore` (4.3):** it returns `Result<Note, NoteRejected>`, a narrower `Extract` of the
  port's error type. That still fits every caller, so deviation 4 is fine.
- **In-memory adapter (4.4):** it returns `ok`/`err`, and an invalid seed still throws (D5) from
  `seeded()`.
- **localStorage adapter (4.5), apart from finding 1:**
  - `fromStorage` wraps the `Storage` calls, including the `globalThis.localStorage` lookup, which
    throws `SecurityError` when blocked.
  - Parsing runs outside it.
  - `settle` turns any other throw into a rejection.
  - `list` skips unreadable entries; `get` and `save` return `unreadable`.
  - An empty prefix still throws (D5).
  - Deviation 3 (the detail gives the key and the reason) only adds information and is fine.
- **HTTP adapter (4.6), apart from findings 2 and 3:**
  - A `fetch` rejection is `unavailable`.
  - A non-2xx is `unavailable` with `<METHOD> <path> failed with <status>: <text>`.
  - A bad body is `unreadable`.
  - A 400, a note that fails its schema, and `.`/`..` on save are `rejected`.
  - `get` and `delete` of `.`/`..` are `ok`, as before.
  - The doc comment is rewritten in terms of `ok` and `err`.
- **Contract test (4.7):** `recording()` answers a missing route with a 404 and fails in
  `onTestFinished`. I reproduced this: with `routes.delete("/:id", …)` removed from
  `services/api`, 2 tests failed, each with "the client uses a route the API does not offer:
  DELETE /notes/…". There is a case for a rejected `fetch`, and the 141/163/209/220 cases expect
  the matching `err`.
- **App fixtures (4.11):**
  - `failingFirstList`, `brokenRepository` and `refusingSaves` return `err`.
  - `okValue` throws on `err` (deviation 1: Biome rejected the name `valueOf`).
  - Every direct read of the adapter in the app tests goes through `okValue`, including the
    `expect.poll` checks, which now can't pass on an `err`.
- **Unmarked `throw` statements in `packages/adapters` (outside tests):** the only ones left in the
  notes code are the two D5 sites (empty prefix, invalid seed). The identity and assistant throws
  belong to b5 and b6. HANDOFF.md lists these sites for b7.
- **Check commands, run by me:**
  - `timeout 300 pnpm code-check`: exit 0, with no diagnostics. Tests: lib 6, components 34,
    use-cases 239, adapters 129, widgets 41, features 71, app-web 46. These match the summary.
  - `pnpm test:slow`: exit 0 (services/api 47, adapters contract 21).
- **Red tests (spot checks, each reproduced red in a scratch copy):**
  - r1: `!listed.ok` changed to `listed === undefined` made the `loadNotes` storage-failure test
    fail (1 of 53).
  - r10: a catch-all `settle` made "rejects instead of reporting an outage…" fail.
  - r12: rethrowing in `request()` made "reports a request that cannot be sent as unavailable"
    fail (1 of 21).
- **Manual steps:**
  - I ran steps 3–5: step 3 gave 16 passed, and steps 4 and 5 printed nothing.
  - Step 6 reproduced as described.
  - Steps 7–8 are scripted and use port 5205 throughout.
  - Every behaviour the node adds has a step or a named test.
- **Evidence:** the four screenshots match the log and the summary (the red "Could not load your
  notes." alert while blocked; "Saved" and the reloaded list once unblocked). SUMMARY.md claims
  only what its logs show, and it lists what was not verified.
- **Scope:** the change touches only the node's files. The `index.ts` and ARCHITECTURE edits are
  one line each, as the DAG's add-only note expects.

I deleted my scratch copy, and the worktree was left untouched.
