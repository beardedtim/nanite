# Step 0: move `Clock` and `IdGenerator` to a shared place

## Files changed

- `packages/use-cases/system/ports.ts` (new): `Clock` and `IdGenerator`. The `IdGenerator` doc now
  says "Fresh, unique IDs" instead of "note IDs", since it is no longer Notes-only.
- `packages/use-cases/notes/ports.ts`: now holds only `NotesRepository`.
- `packages/use-cases/notes/createNote.ts`, `notes/updateNote.ts`, `notes/testPorts.ts`: import
  `Clock` / `IdGenerator` from `../system/ports`.
- `packages/use-cases/index.ts`: re-exports `Clock` and `IdGenerator` from `./system/ports`, so the
  public `@nanite/use-cases` surface is unchanged.

Adapters (`packages/adapters/system/{clock,ids}.ts`) and the web app (`App.tsx`,
`state/useNotesState.ts`, `test/renderApp.tsx`) already import these types from the
`@nanite/use-cases` entry, so they needed no change.

## Claims and evidence

| Claim                                                | Evidence                                  |
| ---------------------------------------------------- | ----------------------------------------- |
| fmt, lint, types and tests are all clean (exit 0)    | `code-check.log` (last line `exit=0`)     |
| Behaviour unchanged: same test files and counts pass | `red-tests.md` table, `code-check.log`    |
| Public exports still work for adapters and apps      | `code-check.log` (`check:types` all Done) |

## Deviations from the plan

None.

## Unverified

None. (No runtime change, so the app was not launched.)
