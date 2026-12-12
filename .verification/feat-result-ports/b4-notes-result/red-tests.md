# Red tests: b4-notes-result

Each behaviour below was broken with one deliberate bug, the guarding tests ran and failed, and the
file was restored from a backup and checked with `cmp` (byte-identical). The helper that did this is
`red/red.sh`; each run's full output is `red/<id>.log`, whose last lines are in the table. Every run
printed `restored byte-identical`.

Before the code changed, the new tests were also run against the old code and failed:
use-cases 20 of 53 notes tests; in the in-memory and localStorage tests, at least 40 (that run's
output was cut at 40 lines and not saved); and the contract test 21 of 21
(`red/contract-before-http-change.log`).

## Use-cases (`packages/use-cases/notes/`)

| id | Behaviour | Deliberate bug | Went red |
| --- | --- | --- | --- |
| r1 | `loadNotes` reports a `list` err as "Could not load your notes." | `loadNotes.ts`: `if (!listed.ok)` → `if (listed === undefined)` | `loadNotes > reports a failure instead of throwing when storage fails` (1 failed / 53) |
| r1b | same, seen in the app | same bug, run on `apps/web/test/recovering-from-storage-errors.test.tsx` | `loads the notes again before creating one after a failed load`, `tells the user when the notes cannot be loaded` (2 failed / 4) |
| r2 | a throwing clock or ID source in `createNote` is a bug and reaches the safety net (`unexpectedNotesFailure`) | `createNote.ts`: wrap `clock.now()`/`ids.next()` in `try/catch` yielding "Could not create the note." | `reports a failure and stores nothing when the clock fails`, `… when no ID can be made` (2 failed / 6): expected `Something went wrong with your notes.` |
| r2b | `createNote` reports a `save` err | `if (!saved.ok)` → `if (saved === undefined)` | `createNote > reports a failure instead of throwing when storage fails` |
| r3 | `updateNote` reports a `get` err as "Could not save the note." | `if (!found.ok)` → `if (found === undefined)` | `updateNote > reports a failure instead of throwing when the note cannot be read` |
| r3b | `updateNote` reports a `save` err | `if (!saved.ok)` → `if (saved === undefined)` | `updateNote > reports a failure instead of throwing when the save fails` |
| r3c | a throwing clock in `updateNote` reaches the safety net | catch `clock.now()` and fall back to the old `updatedAt` | `updateNote > reports a failure and stores nothing when the clock fails` |
| r3d | `neverThrows`: the `updateNote` row now expects `unexpectedNotesFailure` | put `yield { type: "notesSaving" }` back inside its own `try/catch` | `neverThrows > updateNote > reports a failure instead of throwing when something goes wrong after its first event` |
| r4 | `deleteNote` reports a `delete` err | `if (!deleted.ok)` → `if (deleted === undefined)` | `deleteNote > reports a failure instead of throwing when storage fails` |
| r5 | a repository that throws (a bug) is reported as `unexpectedNotesFailure`, not as a storage failure | `loadNotes.ts`: wrap `list()` in `try/catch` yielding "Could not load your notes." | `loadNotes on a repository that throws > reports the unexpected failure last and returns its fallback` |

Excerpt (r2):

```
-     "message": "Something went wrong with your notes.",
+     "message": "Could not create the note.",
```

## Adapters (`packages/adapters/`)

| id | Behaviour | Deliberate bug | Went red |
| --- | --- | --- | --- |
| r6 | `noteToStore` gives `rejected`, so every adapter's bad save is `rejected` (shared suite) | `shared/storedNote.ts`: kind `"rejected"` → `"unreadable"` | in-memory and localStorage `refuses to save a note without an ID …` and `… not ISO 8601 …` (4 failed / 47) |
| r7 | in-memory `save` returns the `rejected` err and stores nothing | drop the `if (!valid.ok)` check and store the note | in-memory `refuses to save …` (2 failed / 14) |
| r8 | a throwing `Storage` call is `unavailable` | `fromStorage` catch: kind `"unavailable"` → `"unreadable"` | `reports every call as unavailable when storage is blocked` |
| r9 | `get` of an unreadable entry is `unreadable`, naming its key | return `ok(undefined)` for an unreadable entry | `reports getting it as unreadable, naming its key` ×4 |
| r9b | `save` over an unreadable entry is `unreadable` and writes nothing | `"unreadable" in existing.value` → `existing.value === "never"` | `refuses to save over it and leaves it as it was` ×4 |
| r10 | only `Storage` calls are caught: a throw in the adapter's own code rejects (bug) | `settle` catches everything and returns `unavailable` | `rejects instead of reporting an outage when its own code fails` |

Excerpt (r8):

```
AssertionError: expected { ok: false, error: { …(2) } } to strictly equal { ok: false, error: { …(2) } }
```

### HTTP adapter, through the contract test (`pnpm test:slow`, Docker)

| id | Behaviour | Deliberate bug | Went red |
| --- | --- | --- | --- |
| r12 | a `fetch` that rejects is `unavailable` | `request()` catch rethrows | `reports a request that cannot be sent as unavailable` (1 failed / 21) |
| r13 | a 400 on save is `rejected` with the API's reason | 400 → `{ kind: "unavailable", detail }` | `reports a note the API refuses as rejected, with the API's reason` |
| r14 | a body that is not JSON is `unreadable` | `read()` kind → `"unavailable"` | `… body that is not JSON > reports it as unreadable, with its own message` |
| r15 | any other status is `unavailable` with status and text | `unexpected()` kind → `"unreadable"` | `reports the status and the API's error as unavailable when the API fails` |
| r16 | `.`/`..` on save is `rejected` | kind → `"unavailable"` | `refuses to save a note with the ID .`, `… ..` (2 failed / 21) |

Excerpt (r13):

```
-     "kind": "rejected",
-     "reason": "✖ Invalid UUID
+     "detail": "✖ Invalid UUID
```

### The contract test's missing-route check (Step 4.7)

`recording()` no longer throws on a route the API does not offer: it answers 404 and fails the test
in `onTestFinished`, naming the request. Proof: the `routes.delete("/:id", …)` block was removed
from `services/api/src/notes/routes.ts`, `pnpm test:slow` run in `packages/adapters`, then the file
restored from a backup (`cmp`: identical; `git status` clean for `services/`). Log:
`missing-route-proof.log`.

```
 FAIL  |contract| … > treats deleting an unknown ID as done
Error: the client uses a route the API does not offer: DELETE /notes/missing
 ❯ http/httpNotesRepository.contract.test.ts:75:13
     73|   onTestFinished(() => {
```

2 failed / 21 (`deletes only the note with the given ID` and `treats deleting an unknown ID as
done`), both naming `DELETE /notes/…`.

## App tests (`apps/web/test/`)

| id | Behaviour | Deliberate bug | Went red |
| --- | --- | --- | --- |
| r11 | `okValue` makes a check on the repository fail on an `err` (the old `expect.poll(() => notes.get(…)).toBeDefined()` passed on any `Result`) | in-memory `get("note-1")` returns `err({ kind: "unavailable" })` | `moving-on-from-notes`: `leaves the user where they went if they move on while a new note waits`, `leaves the user on the note they opened while a new note waits` (2 failed / 4) |

Excerpt (r11):

```
Error: the notes repository failed: {"kind":"unavailable","detail":"deliberate"}
     30|       .poll(async () => okValue(await notes.get("note-1")))
Caused by: Error: Matcher did not succeed in time.
```

r11 also needed `err` imported in `inMemoryNotesRepository.ts`; that line was backed up and restored
separately, also byte-identical.

## Review round 1 (r17–r19)

Each new test was first run against the code as it stood before the fix, and failed:
`red/r17-localStorage-stringify-before-fix.log` (1 failed / 34: "promise resolved … instead of
rejecting", with kind `unavailable`), and `red/r18-r19-contract-before-fix.log` (2 failed / 23).
Then each fix was undone with `red/red.sh` and restored, `cmp`-identical:

| id | Behaviour | Deliberate bug | Went red |
| --- | --- | --- | --- |
| r17 | localStorage `save` rejects (bug) when the note cannot be written as JSON, and writes nothing | `JSON.stringify(entry)` moved back inside the `fromStorage` callback | `rejects instead of reporting an outage when a note cannot be written as JSON` (1 failed / 34) |
| r18 | HTTP `save` rejects (bug) when the note cannot be written as JSON | `init` (with its `JSON.stringify`) built inside the `try` around `send` | contract `rejects instead of reporting an outage when a note cannot be written as JSON` (1 failed / 23) |
| r19 | HTTP: a body that fails while it is being read is `unavailable`, not `unreadable` | `read()` back to one `response.json()` mapped to `unreadable` | contract `reports a body that fails while it is read as unavailable` (1 failed / 23) |

The first try at r18 moved only the `send` call. `init` was still built before the `try`, so the
test passed (exit 0). That wasn't the original fault, so r18 was redone as above. Only the
second run's log is kept.
