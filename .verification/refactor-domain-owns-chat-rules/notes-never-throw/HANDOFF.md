# Hand-off: notes-never-throw

## For `notes-pipe`

- Every exported notes use-case (`loadNotes`, `createNote`, `updateNote`, `deleteNote`) now never
  rejects, including on a caller's `throw()`. An unexpected throw becomes
  `{ type: "notesFailed", message: "Something went wrong with your notes." }` and the use-case
  returns its fallback (`undefined`, or `false` for `deleteNote`). So the `try`/`catch` and
  `unexpectedFailure` in `apps/web/src/state/useNotesState.ts` are now redundant and can go.
- The message constant is `unexpectedNotesFailure` in `packages/use-cases/notes/reportingFailures.ts`.
  It is deliberately **not** exported from `packages/use-cases/index.ts`; the app must not import
  it (or any wording). Its text is identical to the app's `unexpectedFailure` message
  (`useNotesState.ts:32`), so deleting the app's copy changes nothing the User sees.
- `return()` is not covered: it abandons the use-case without an ending event. Your ARCHITECTURE.md
  "Never throws" / "Cancelling" paragraphs should say so (plan, "The 'never throws' guarantee,
  exactly").
- `.docs/ARCHITECTURE.md` was not touched here; both paragraphs are yours.
