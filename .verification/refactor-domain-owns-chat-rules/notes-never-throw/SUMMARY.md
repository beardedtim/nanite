# Summary: notes-never-throw (plan step 6, code only)

## Files changed

- `packages/use-cases/notes/reportingFailures.ts` (new): `unexpectedNotesFailure` and
  `reportingFailures`, as in the plan. Not exported from `packages/use-cases/index.ts`.
- `packages/use-cases/notes/loadNotes.ts`, `createNote.ts`, `updateNote.ts`, `deleteNote.ts`: each
  body moved unchanged into a private generator (`loading`, `creating`, `updating`, `deleting`)
  above the first export; each export keeps its name, signature and `async function*` shape and
  does `return yield* reportingFailures(<private>, fallback)`. Doc comments gain "Never throws:
  every failure is reported as `notesFailed`."
- `packages/use-cases/notes/events.ts`: header gains "Every failure is reported as `notesFailed`;
  the use-cases never throw."
- `packages/use-cases/notes/neverThrows.test.ts` (new): the plan's test file (5 tests).

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| `neverThrows.test.ts` passes, 5 tests | `code-check.log` (use-cases test run); MANUAL_TEST_STEPS step 1 |
| Each of the 5 tests went red under its break, restored byte-identical | `red-tests.md`, `red-*.log` |
| Existing notes tests unchanged and passing | `git status` shows no `*.test.ts` modified except the new file; notes suite 49 passed (44 before + 5) |
| `@nanite/use-cases` test count 119 before, 124 after | baseline run with changes stashed (`git stash -u`): 119 passed; after: 124 passed (`code-check.log`) |
| `pnpm code-check` exits 0 with no diagnostics | `code-check.log` |

## Deviations

- Private `updating`/`deleting` take `UpdateNoteInput`/`DeleteNoteInput` (the exported type
  aliases, referenced above their declaration; TS type aliases are hoisted, and Biome's
  `useExportsLast` only constrains where export statements sit).
- `reportingFailures`'s doc comment adds two sentences from the plan's Risks (a throw after a write
  stored its note is still reported as a failure; `return()` is not covered), since Risk 5 says
  this is "documented in `reportingFailures`".
- The plan's test helper `portsWithANote` is named `portsWithOneNote`: Biome's `useNamingConvention` (strictCase) reports `ANote` as an info, which fails `check:lint`. Renamed after the red runs; behaviour unchanged.
- `.docs/ARCHITECTURE.md` not touched (moved to `notes-pipe`, per the DAG).

## Unverified

- The `code-check` baseline was not run before the first edit; only the use-cases test count was
  baselined (by stashing the changes afterwards).
