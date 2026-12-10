# Red tests: notes-never-throw

Each break was applied to a backup-copied file, `neverThrows.test.ts` was run, and the file was
restored from the backup and checked byte-identical (`sha256sum` before and after). Full output of
each run is in the `red-*.log` file named.

| Behaviour | Deliberate bug | Test that went red | Log |
| --- | --- | --- | --- |
| `loadNotes` reports a caller's `throw()` | `loadNotes.ts`: `return yield* loading(ports);` (no wrapper) | `loadNotes > reports a failure instead of throwing…` — `Error: boom` escaped | `red-load.log` |
| `createNote` reports a caller's `throw()` | `createNote.ts`: `return yield* creating(ports);` | `createNote > reports a failure…` and `reportingFailures > keeps its fallback…` — `Error: boom` escaped | `red-create.log` |
| `deleteNote` reports a caller's `throw()` | `deleteNote.ts`: `return yield* deleting(input, ports);` | `deleteNote > reports a failure…` — `Error: boom` escaped | `red-delete.log` |
| `updateNote` reports its own failure message | `updateNote.ts`, `updating`'s `catch`: `throw new Error("rethrown");` instead of yielding `notesFailed` and returning | `updateNote > reports a failure…` — expected message `"Could not save the note."`, received `"Something went wrong with your notes."` | `red-update.log` |
| A throw at the final `notesFailed` keeps the fallback | `reportingFailures.ts`: the second `try`/`catch` removed, leaving a bare `yield` | `reportingFailures > keeps its fallback…` — `Error: again` escaped | `red-fallback.log` |

Each log ends with `restored byte-identical: <file>`.

Note: a first attempt at the last break removed only the `try {` line, which was a syntax error
("no tests"), not a red. It was redone as above; `red-fallback.log` is the redone run.
