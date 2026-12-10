# Red tests: notes-routes

Each break was applied by `red.py` (in this folder). It backs up the file, applies one change, runs
only the guarded test (`pnpm exec vitest run <test file> -t "<test>"` in `services/api`),
restores the backup and checks it with `cmp`. Each log holds the diff of the break, the full test
output, and the `cmp` result. Every restore was byte-identical (`cmp`
exit 0). Re-run with `python3 .verification/feat-api-service/notes-routes/red.py [name ...]`.

| # | Test (`test/notes.test.ts`) | Break (plan's) | Failure | Log |
| --- | --- | --- | --- | --- |
| 1 | gives back a note as it was put, unknown fields included | `store.ts`: `unknown_fields` dropped from both `select`s | `expected { …(5) } to strictly equal { …(9) }` (unknown fields missing) | `red-01-unknown-fields-kept.log` |
| 1b | (same test; its note now also holds unknown fields named `unknownFields` and `created_at`) | `wire.ts`: `toStored` also spreads the unknown fields into the row (`…, unknownFields, ...unknownFields`) | `expected { colour: 'green', …(5) } to strictly equal { …(9) }` | `red-01b-unknown-fields-not-spread-into-row.log` |
| 2 | lets a known field win over an unknown field of the same name | `wire.ts`: merge as `{ ...known, ...unknownFields }` | `expected { …(6) } to strictly equal { …(6) }` (`title: "Old title"`) | `red-02-known-field-wins.log` |
| 3 | replaces a note put again under the same ID | `store.ts`: `on conflict do nothing` | `expected [ { pinned: true, …(5) } ] to strictly equal [ { …(6) } ]` | `red-03-put-replaces.log` |
| 4 | refuses a note whose ID is not a UUIDv7, and stores nothing | `wire.ts`: `z.uuid({ version: "v7" })` → `z.string()` (lowercase check kept) | `expected 204 to be 400` | `red-04-uuidv7-only.log` |
| 5 | refuses an uppercase ID | `wire.ts`: the lowercase `.refine` removed | `expected 204 to be 400` | `red-05-lowercase-only.log` |
| 6 | refuses a note whose body ID differs from the path | `routes.ts`: the `note.data.id !== param("id")` check removed | `expected 204 to be 400` | `red-06-body-id-matches-path.log` |
| 7 | refuses a timestamp that would not read back the same | `wire.ts`: `.datetime({ precision: 3 })` → `.datetime()` | `expected 204 to be 400` (the microsecond timestamp is stored, rounded) | `red-07-millisecond-timestamps.log` |
| 8 | refuses a body that is not JSON with 400 | `routes.ts`: the `try`/`catch` around `context.req.json()` removed | `expected 500 to be 400` | `red-08-malformed-json-400.log` |
| 9 | finds no note for an unknown or malformed ID | `routes.ts`: `GET /:id` parses the ID with `z.string()`, so `missing` reaches SQL | `expected 500 to be 404` | `red-09-malformed-id-finds-nothing.log` |
| 10 | deleting an unknown or malformed ID is done | `routes.ts`: `DELETE` answers 404 when no note has the ID | `expected 404 to be 204` | `red-10-delete-missing-is-done.log` |
| 11a | answers a failure with a plain message, and logs the cause | `api.ts`: `onError` returns `String(cause)` | `"error": "Error: write CONNECTION_ENDED localhost:…"` received | `red-11a-failure-plain-message.log` |
| 11b | (same test) | `api.ts`: the `log("Request failed", cause)` call removed | `expected [] to strictly equal [ { message: 'Request failed', …(1) } ]` | `red-11b-failure-logged.log` |

Review round 1 added `test/unstorable-notes.test.ts`. Its `it.each` "refuses a note Postgres cannot
store: <case>" has 7 cases (a NUL in the title, in the body, deep in an unknown field, in a field
name; a lone surrogate in the title, in an unknown field; year 0000), plus "refuses an unknown field
named __proto__". Each case asserts 400, the error text and path, that nothing was stored, and that
nothing was logged. All breaks are in `services/api/src/notes/wire.ts`:

| # | Break | Tests run (`-t`) | Failure | Log |
| --- | --- | --- | --- | --- |
| 12a | the NUL check in `unstorable` removed | "…: a NUL" (4 cases) | `4 failed`; `expected 500 to be 400` (Postgres refuses the text) | `red-12a-nul-refused.log` |
| 12b | the lone-surrogate check in `unstorable` removed | "…: a lone surrogate" (2 cases) | `2 failed`; `expected 204 to be 400` (title) and `expected 500 to be 400` (jsonb) | `red-12b-lone-surrogate-refused.log` |
| 12c | field names not checked (`keyProblem` ignores `unstorable(key)`) | "…: a NUL in a field name" | `expected 500 to be 400` | `red-12c-field-names-checked.log` |
| 12d | only the top level is checked (no recursion below it) | "…: a NUL deep in an unknown field" | `expected 500 to be 400` | `red-12d-checked-at-any-depth.log` |
| 12e | the year-0000 `refine` on `timestamp` removed | "…: year 0000" | `expected 500 to be 400` | `red-12e-year-0000-refused.log` |
| 13 | the `__proto__` check in `keyProblem` removed | "refuses an unknown field named __proto__" | `expected 204 to be 400` (the field was dropped without a word) | `red-13-proto-field-refused.log` |

Every break above was re-run after round 1 (all 19 logs are fresh), and every restore was
byte-identical.

Test 10 also deletes an existing note first and checks the list is empty afterwards; test 11 also
covers `onError` from `services-layer`, which had no test until now.
