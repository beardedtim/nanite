# Summary: notes-pipe (plan step 7, plus step 6's ARCHITECTURE.md paragraphs)

## Files changed

- `apps/web/src/state/useNotesState.ts`: `runNow` is now `drain(start(), dispatch)`, using the shared
  `./drain`. Deleted `unexpectedFailure`, the local `drain`, the `Dispatch` type, and the
  `try`/`catch` with its comment. `loadNow` and `write` no longer pass a fallback to `runNow`;
  `fallback` stays only on `write`, for a load that failed. The serial queue and load-before-write
  are unchanged. The header comment never mentioned the catch, so it is unchanged.
- `.docs/ARCHITECTURE.md`, "Shape of a use-case": the "Callers cancel by calling `return()`…"
  paragraph is replaced in place by the plan's "Cancelling" wording, with the plan's "Never throws"
  paragraph before it. Both sit after the `askAssistant` code block and before "Synchronous
  acceptance". "Event flow" is untouched.
- Review round 1 (`REVIEW-1.md`): "Never throws" is reworded to cover the use-case's own work only,
  and to say a caller's `throw()` is covered only where the use-case says so, since `sendMessage`
  still rethrows a `throw()` delivered at `messageSent`.

## Claims and evidence

| Claim                                                                                      | Evidence                                        |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| The three notes app suites pass unchanged (17 tests)                                       | `notes-tests.log`                               |
| Skipping `dispatch` in `runNow` turns "tells the user when the notes cannot be loaded" red | `red-tests.md`, `red-break.log`                 |
| The break was restored byte-identical                                                      | `red-tests.md` (`cmp` against the backup)       |
| The whole app suite passes 5 runs in a row (33 tests each)                                 | `repeat-runs.log`                               |
| Both Definition-of-done greps print nothing (exit 1)                                       | run by hand; MANUAL_TEST_STEPS step 3           |
| No app test, feature, widget or component file changed against `main`                      | `git diff --stat main -- …` printed nothing     |
| `sendRefusal` is named only in `packages/use-cases/chat/prepareMessage.ts`                 | `grep -rln sendRefusal apps packages` (by hand) |
| Notes still work in the dev app: a new titled note is listed and no error is shown         | `01-note-listed.png` (from `record.mjs`)        |
| `pnpm code-check` exits 0 with no diagnostics                                              | `code-check.log` (`exit=0`)                     |

Test counts: `apps/web` 33 before and 33 after (no test changed). Other packages untouched.

## Deviations

- "Never throws" is placed before "Cancelling" (the plan lists Synchronous acceptance, Never throws,
  Cancelling, but the prepare-message hand-off fixed Synchronous acceptance after the "Callers
  cancel…" paragraph, which Cancelling replaces in place). All three still follow the code block.

## Unverified

None.
