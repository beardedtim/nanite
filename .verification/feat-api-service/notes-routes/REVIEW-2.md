VERDICT: APPROVE

# Review 2: notes-routes

## Check commands (run by the reviewer in the worktree, unpiped)

- `timeout 600 pnpm code-check`:
  - **First run: exit 1.** `packages/components` failed to load one test file in Chromium:
    `rich-text-editor/rich-text-editor.test.tsx`, `TypeError: Failed to fetch dynamically imported
    module`. Prettier, Biome (`Checked 188 files … No fixes applied.`) and the type checks were clean.
    This node changes nothing under `packages/` or `apps/` (`git status` shows nothing there).
  - **Re-run: exit 0**, with no warnings or infos. use-cases 133, components 34, adapters 67, widgets
    39, features 60, apps/web 33.
  - The first failure is a flaky Vite browser import, not this node. Worth knowing if it recurs on
    the feature branch.
- `timeout 900 pnpm test:slow`: **exit 0**. `services/api`: `Tests 23 passed (23)`.

## Round 1 findings: how each was resolved

1. **should-fix, 500 for unstorable bodies: resolved.**
   - What changed: `wire.ts` walks the raw body before the object schema (`z.unknown().superRefine(…)
     .pipe(…)`). It reports a NUL or a lone surrogate in any string or field name, at any depth, and
     `timestamp` refuses year `0000`.
   - Probes against `pnpm start` on the dev database, port 5202. Each answered **400** with a
     readable error and path, and the log held no `Request failed`:
     - NUL in the title (`→ at title`), in a field name (`→ at ["a\u0000"]`), and deep in an unknown
       field (`→ at x[0].y[0]`);
     - a lone high surrogate in the title;
     - a lone low surrogate in a field name;
     - a reversed pair `\ude00\ud83d`;
     - year 0000 (`→ at createdAt`).
   - The literal text `\u0000` (an escaped backslash) is still accepted (204) and reads back
     unchanged, so the check does not over-match.
   - **Astral characters are still accepted.** A note with `🛒 😀` (the second sent as a JSON-escaped
     surrogate pair, `\ud83d` followed by `\ude00`), `𝄞`, `𠀀`, a ZWJ family `👨‍👩‍👧`, a flag `🇳🇱`, CJK, and a field named
     `🔑` got 204 and read back identical. `/\p{Cs}/u` matches only unpaired surrogates.
2. **nit 1, Ctrl-C claim: resolved.** `SUMMARY.md` and step 7's **Expect** now say `Stopping.` is
   printed. Re-checked under a pseudo-terminal: `PORT=5202 pnpm dev:api`, then Ctrl-C, printed
   `^CStopping.` and then pnpm's `Command failed with signal "SIGINT"`. SIGTERM to `pnpm start`
   printed `Stopping.` too.
3. **nit 2, lone surrogate: resolved.** It is now a 400, as finding 1 shows.
4. **nit 3, `__proto__`: resolved.** A 400 `✖ A field cannot be named __proto__` at the top level
   (`→ at __proto__`) and deep down (`→ at x.a[0].__proto__`).
5. **nit 4, column-name collisions: resolved.** Test 1's note now holds `unknownFields` and
   `created_at`, and break 1b (spreading the unknown fields into the row) is recorded red.
6. **nit 5, hand-off: resolved.** `HANDOFF.md` says that `GET` and `DELETE` ignore the ID's case,
   and lists the new 400 texts. The texts match what I saw on the wire.

## New findings

### nit

1. **A deeply nested unknown field still gets a 500.** This is not new in this round: it comes from
   `.catchall(z.json())` in `wire.ts:101`, and zod recurses through it. A body whose unknown field
   nests arrays 5000 deep answered `500 {"error":"Something went wrong."}`. The log showed
   `Request failed: RangeError: Maximum call stack size exceeded`, from zod's `schemas.js`. 1000
   levels deep is accepted.
   - Impact: only a hostile or broken client sends this. The server survives (`onError` catches it),
     but the client gets a 500 for its own mistake and the log gets noise.
   - Fix, if wanted: bound the depth in `findUnstorable`, and answer 400 past a limit (e.g. 100)
     before the pipe runs. Fine to leave for a follow-up.
2. **The "Not covered" curl in `MANUAL_TEST_STEPS.md` is marked "not run by hand".** I ran it as
   written. It answers `HTTP/1.1 400 Bad Request` with exactly the stated body, so the note can drop
   that caveat.

## Breaks reproduced by the reviewer

In a scratch copy, with my own edits to `wire.ts` and not `red.py`:

| Break | Test (`-t`) | Result |
| --- | --- | --- |
| 12d: recursion removed; only top-level strings are checked | "a NUL deep in an unknown field" | `expected 500 to be 400`; `1 failed \| 7 skipped` |
| 12b: lone-surrogate check disabled | "a lone surrogate" | `expected 204 to be 400` and `expected 500 to be 400`; `2 failed \| 6 skipped` |
| 13: `__proto__` check disabled | "__proto__" | `expected 204 to be 400`; `1 failed \| 7 skipped` |

After `cmp` confirmed the restore, all 23 tests passed. These match `red-tests.md` rows 12b, 12d
and 13.

## Re-checked and still sound

- Manual steps 2–4 still give the literal **Expect**s after the schema change (204, the list,
  `{"error":"✖ Invalid UUID\n  → at id"}`). Step 7 is as described above.
- SQL safety, routes and statuses, and the `{ ...unknown, ...known }` merge are unchanged from round
  1. Moving the helpers into `test/notes.ts` is plain refactoring: it is not a `*.test.ts` file, and
  the Biome override for `services/api/test/**` covers it.
- The new tests check the status, the error text and path, that nothing was stored, and that
  nothing was logged, so a regression back to 500 is caught.

## Cleanup

The dev database and its `nanite-api_database` volume are removed (`down -v`). No API process is
left running, and the scratch copy is deleted. The worktree is unchanged apart from this file.
