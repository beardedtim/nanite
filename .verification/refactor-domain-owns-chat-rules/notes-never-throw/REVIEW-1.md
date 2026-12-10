# Review 1: notes-never-throw

VERDICT: CHANGES REQUESTED

## Findings

### should-fix

- `MANUAL_TEST_STEPS.md:28` (step 5): the undo is `git checkout packages/use-cases/notes/loadNotes.ts`.
  While the node is uncommitted, which is when the orchestrator runs these steps to accept it, that
  restores `loadNotes.ts` from the index, which matches the feature branch. It throws away the node's
  whole change to `loadNotes.ts` (the private `loading`, the wrapper, the doc comment), not only the
  break. The step's own text never says to commit first. Failure: the orchestrator runs step 5, then
  commits. `loadNotes` loses its never-throws guarantee, and `neverThrows.test.ts` goes red on the
  feature branch. Fix: undo the break with a backup instead, as the red runs did (e.g.
  `cp packages/use-cases/notes/loadNotes.ts /tmp/loadNotes.bak` before editing, `cp` it back after),
  or tell the person to reverse the one-line edit by hand.

### nit

- `MANUAL_TEST_STEPS.md` step 3 diffs against `main`. Today that gives the right answer, because the
  feature branch has not changed notes tests since `main`. Diffing against
  `refactor/domain-owns-chat-rules` is what the step means, and it stays right once other nodes merge.
- Quote the pathspec glob in step 3 (`'packages/use-cases/notes/*.test.ts'`) so git expands it, not
  the shell. Unquoted, zsh aborts with "no matches found" if a file is ever renamed away.

## Checked and sound

- **Scope against the DAG row and plan step 6 (code only):** I checked `reportingFailures.ts`
  (`unexpectedNotesFailure`, `reportingFailures`) against the plan's snippet. It matches, plus two
  doc sentences that Risk 5 asks for. The four use-cases now delegate to private `loading`,
  `creating`, `updating` and `deleting` above the first export, with fallbacks `undefined`,
  `undefined`, `undefined` and `false`. Their bodies are unchanged apart from the signature line
  wrapping. Exported names, signatures and the `async function*` shape are kept. The doc comments and
  the `events.ts` header use the plan's wording. ARCHITECTURE.md and `apps/web` are untouched, as the
  deviation requires. `reportingFailures` is not exported from `packages/use-cases/index.ts`.
- **Deviations:** using the exported input type aliases in the private generators is fine, since type
  aliases are hoisted and `useExportsLast` passes. The rename `portsWithANote` → `portsWithOneNote`
  is justified by the lint rule. Neither affects `notes-pipe`.
- **Correctness:** `yield*` forwards a caller's `throw()` through the export into
  `reportingFailures` and then into the private generator. An uncaught throw lands in the wrapper's
  `try`. A throw at the final `notesFailed` is swallowed, and the fallback is returned.
  `updateNote`'s `notesSaving` is inside its own `try`, so its row expects "Could not save the
  note.", as the plan says. `return()` is not covered, and the code documents this.
- **`code-check`:** I ran `timeout 300 pnpm code-check` in the worktree, unpiped to the terminal and
  logged to a file. It exited 0 with no diagnostics. `@nanite/use-cases` ran 124 tests and all passed.
- **Notes suite:** 7 files and 49 tests pass. `git diff --stat main -- '…/notes/*.test.ts'` is empty,
  so no existing test changed.
- **Red tests:** I reproduced 3 of the 5 in a scratch copy, then deleted the copy:
  - With the `deleteNote` wrapper removed, its row fails with `Error: boom`.
  - With `updating`'s catch rethrowing, its row fails on the message: it got "Something went wrong
    with your notes." where it expected "Could not save the note.".
  - With the second `try` in `reportingFailures` removed, "keeps its fallback…" fails with
    `Error: again`.

  All three match `red-tests.md`. The other two logs show the expected failures.
- **Manual test steps 1 to 4:** they run as written from the repo root, and their Expect lines match
  the output (5 passed; 49 passed across 7 files; empty diff; grep exits 1).
- **HANDOFF.md:** covers what `notes-pipe` needs: the guarantee, the fallbacks, that the constant is
  not exported, that its text matches the app's `unexpectedFailure`, the `return()` caveat, and that
  the ARCHITECTURE paragraphs are `notes-pipe`'s job.
- **SUMMARY.md:** every claim is backed by `code-check.log` and the `red-*.log` files. The missing
  `code-check` baseline is honestly listed under Unverified. There are no screenshots; the node has no
  UI.
