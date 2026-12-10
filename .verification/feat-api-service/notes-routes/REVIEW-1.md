VERDICT: CHANGES REQUESTED

# Review 1: notes-routes

## Check commands (run by the reviewer in the worktree, unpiped)

- `timeout 600 pnpm code-check`: **exit 0**. Prettier clean, Biome `Checked 186 files … No fixes
  applied.` with no diagnostics, all `check:types` done, tests: use-cases 133, components 34, adapters
  67, widgets 39, features 60, apps/web 33. No warnings or infos.
- `timeout 900 pnpm test:slow`: **exit 0**. `services/api`: `Test Files 3 passed (3)`,
  `Tests 15 passed (15)`.

## Findings

### should-fix

1. **A body Postgres cannot store gets a 500, not a 400.**
   `services/api/src/notes/wire.ts:6-26`. The plan says `PUT` answers 400 when the body "is invalid",
   and keeps 500 plus `log("Request failed", …)` for real failures. Two kinds of valid-looking input
   pass the schema but fail in Postgres:
   - A NUL character (`\u0000`) anywhere in a string: in `title`, in `body`, in an unknown field's
     value, or in an unknown field's key. `text` refuses it (`invalid byte sequence`), and `jsonb`
     refuses it too (`\u0000 cannot be converted to text`, code 22P05).
   - Year `0000` in a timestamp, e.g. `"createdAt":"0000-01-01T00:00:00.000Z"`. It matches
     `z.iso.datetime({ precision: 3 })`, and JavaScript's `toISOString()` can produce it, but Postgres
     refuses it (`date/time field value out of range`, code 22008).

   Probe against `pnpm start` on the dev database: all four (`nul-title`, `nul-unknown`, `nul-key`,
   `year0`) answered `500 {"error":"Something went wrong."}`, and the server logged
   `Request failed: PostgresError …` for each.

   Failure scenario: a user pastes text that holds a NUL character into a note. The client gets a 500
   and treats it as a server fault, not as "cannot be saved". The service logs it as a failure. In the
   `http-notes-contract` run, `failOnLog` turns such a save into a failing test, and the plan calls a
   500 there a bug. It also breaks decision 9's promise that a timestamp the API accepts reads back as
   it was sent.

   Fix: in `wire.ts`, refuse a string containing `\u0000` in `title`, in `body`, and in every unknown
   field's keys and string values. This needs a recursive check: `JSON.stringify(…).includes("\\u0000")`
   would also refuse the literal text `\u0000`. Also refuse year `0000` in `timestamp`. Each gets its
   own 400 test, red under its break (e.g. "refuses a note Postgres cannot store"). While there,
   consider refusing ill-formed strings (`!s.isWellFormed()`), see nit 2.

### nit

1. **The claim that Ctrl-C under `tsx watch` prints no `Stopping.` is wrong.** It appears in
   `SUMMARY.md` "Unverified" and `MANUAL_TEST_STEPS.md` "Not covered". The node's own `dev-api-1.log`
   and `dev-api-2.log` both show `Stopping.`. I ran `PORT=5202 pnpm dev:api` under a real
   pseudo-terminal and sent Ctrl-C (`\003`) while the terminal stayed open, as an interactive shell
   keeps it. The output was `^CStopping.`, then pnpm's `Command failed with signal "SIGINT"`. No tsx
   "Force killing" message appeared, and no `main.ts` process and no API connection to the database
   remained.

   Why it works: the terminal sends SIGINT to the whole foreground group. tsx watch relays SIGINT to
   the child and waits up to 5 s for it to exit, so `main.ts`'s handler runs and closes the server and
   the pool. `Stopping.` is missing only when the terminal itself is torn down as soon as pnpm exits:
   my first run, under `script` with nothing after pnpm, lost the line that way.

   The plan's requirement (main.ts closes the pool on SIGINT/SIGTERM) holds under `pnpm dev:api`. Fix:
   correct the two notes, and add `Stopping.` to step 7's **Expect**.
2. **A lone surrogate is stored changed.** `wire.ts:21-22`: `{"title":"\ud800"}` is accepted (204)
   and reads back as `"�"` (U+FFFD), so the note does not come back as it was sent. This is rare, and
   the fix fits with should-fix 1.
3. **An unknown field named `__proto__` is lost without a word.** `wire.ts:26`: the PUT answers 204,
   but the field never comes back. Zod's object parsing assigns `__proto__`, which sets the result's
   prototype instead of adding the field. No global prototype is polluted. It is harmless, but it
   contradicts "unknown fields are kept". Refusing the key (400) would be honest.
4. **No test pins unknown fields whose names collide with a column name or the internal key.**
   `test/notes.test.ts`. My probe shows they work: `unknown_fields`, `unknownFields`, `created_at` and
   `constructor` all round-trip, because the store aliases columns and keeps unknown fields in their
   own object. But no test would catch a regression such as `toStored` spreading the unknown fields
   into the row. A one-line addition to test 1 would cover it: add `unknownFields: {…}` and
   `created_at: "x"` to the note.
5. **The hand-off does not say that `GET`/`DELETE` ignore the ID's case.** `HANDOFF.md`: `GET
   /notes/<uppercase of a stored ID>` answers 200 with the note, whose `id` is lowercase.
   `http-notes-contract` should know that lookups ignore case and only `PUT` insists on lowercase.

## Deviations in SUMMARY.md, judged

1. `up -d --wait` plus a TCP healthcheck: **sound**. I ran it: `Container nanite-api-database-1
   Healthy`, and the API connected at once.
2. `name: nanite-api`: **sound**. It also gives the volume the name `nanite-api_database`, which the
   orchestrator expects.
3. Step 3, "exactly as sent", with unknown fields first: **acceptable**. Every field and value comes
   back identical (`toStrictEqual` in the tests, and my curl output matches the step's literal
   **Expect**). Only the key order differs. Decision 10's merge cannot keep the sent order anyway
   unless the raw body is stored, and JSON key order carries no meaning. The rewritten **Expect**
   shows the real output literally, so nobody is misled. "Exactly as sent" does break for NUL, year
   0000 and lone surrogates; see should-fix 1 and nit 2.
4. `GET`/`DELETE` accept any UUID: **matches** the plan's table ("not a UUID never reaches SQL"). See
   nit 5 for the case note.
5. Test 10 also checks a real delete: **good**, a stronger test.
6. `config.ts` camelCase keys plus a `noSecrets` ignore with its reason: **sound**. `PORT=abc` gives
   `✖ PORT must be a port number (1–65535).` and exit 1, as the optional check says.
7. `tsx` as a runtime dependency: **correct** for decision 14 (`start` runs through it).
8. `pnpm-workspace.yaml` restored: **verified**. It is unchanged against `feat/api-service`. The
   lockfile diff adds only `@hono/node-server`, `tsx`, `zod` to the importer, esbuild for tsx, and
   peer-suffix churn on `vite`/`vitest`. Nothing unrelated changed version.

## Checked and found sound

- **Routes vs "The notes API" table.** `GET /notes` 200; `GET /notes/:id` 200 or 404
  `{"error":"No such note."}`, also for `missing`, the nil UUID, `<id>%20` and
  `<id>' or 1=1--`; `PUT` 204, and 400 for non-JSON, invalid, uppercase, v4 and path ≠ body;
  `DELETE` 204 for present, missing and malformed IDs (including `x';drop table notes;--`, after
  which the table was intact); anything else 404 `No such route.`. Error bodies are `{ error }` with
  `z.prettifyError` text, never a stack. Malformed JSON is answered in the route and never reaches
  `onError` (the test checks `logged` is empty).
- **Decisions.** 7 (lowercase v7 on PUT); 9 (precision 3, `Z` only; Feb 30, hour 24 and leap second
  are 400; years 0001, 0099, 1800 and 9999 round-trip); 10 (`unknown_fields jsonb`, known fields win,
  test 2 proves the order); 11; 17 (`createApi({ sql, log })`, `main.ts` logs to stderr, no
  `console`, a recording `log` in tests, no spies).
- **SQL safety.** Every query is a `postgres` tagged template (parameters only, no `unsafe`).
  `GET`/`DELETE` IDs pass `z.uuid()` before SQL. The `PUT` ID passes the v7 schema and must equal the
  path. Unknown fields go in through `sql.json`.
- **`{ ...unknown, ...known }`.** Correct, and test 2 proves the order. Unknown fields named
  `unknown_fields`, `unknownFields`, `created_at` and `constructor` round-trip (probed).
- **`main.ts`.** Under `pnpm start`, SIGTERM printed `Stopping.` and the process exited in about 0.1
  s, with an idle keep-alive client connected. Nothing was left running. A database that is down
  ends the start with `ECONNREFUSED` and exit 1. The `onnotice` hand-off from `services-layer` is
  applied.
- **Manual steps 1–8 on port 5202, as written** (fresh volume, worktree root): every **Expect**
  matched. That covers `Applied migrations: 0001_notes.sql.`, `Listening on http://localhost:5202`,
  the 204, the literal list, the 400 body `{"error":"✖ Invalid UUID\n  → at id"}`, 204/204/404,
  `No such route.`, `No migration applied.` after the restart with the note still listed, and pnpm's
  SIGINT message. The optional bad-`PORT` check matched too.
- **Red tests.** I reproduced three by hand in a scratch copy, with my own edits, not `red.py`:
  - 01: `unknown_fields` dropped from the selects → `expected { …(5) } to strictly equal { …(7) }`.
  - 05: lowercase refine made a no-op → `expected 204 to be 400`.
  - 09: `GET` parses with `z.string()` → `expected 500 to be 404`.

  Each gave `1 failed | 10 skipped`. After restoring, all 11 passed.
- **Layering.** Nothing under `services/` imports `@nanite/*`, React or UI. `index.ts` is unchanged
  and still exports only `createApi`, `migrate` and their types. `apps/web` and `packages/` are
  unchanged. The node stays inside its DAG row.
- **Evidence.** The `SUMMARY.md` claims match the logs, except the "Unverified" claim (nit 1).

## Cleanup

The dev database and its `nanite-api_database` volume are removed (`down -v`). The scratch copy is
deleted. No API process is left running. The worktree is unchanged by the review, apart from this
file.
