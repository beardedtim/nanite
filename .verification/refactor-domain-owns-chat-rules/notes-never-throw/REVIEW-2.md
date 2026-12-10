# Review 2: notes-never-throw

VERDICT: APPROVE

## Earlier findings

- **should-fix, step 5's `git checkout` undo: resolved.** Step 5 now copies `loadNotes.ts` to a
  backup, applies the break, runs the tests, restores the file from the backup, and checks it with
  `cmp`. I ran the block as written in a scratch copy of the worktree, which I then deleted:
  - The vitest run failed with `Tests  1 failed | 4 passed (5)` and `Error: boom`.
  - `cmp` printed nothing, then `restored` was printed.
  - The sha256 of `loadNotes.ts` was the same before and after.
- **nit, step 3 diffed against `main`: resolved.** It now diffs against
  `refactor/domain-owns-chat-rules`. The feature branch has moved, but `archive-stops-reply` and
  `send-never-throws` did not touch notes tests, so the step still prints nothing, as expected.
- **nit, unquoted pathspec: resolved.** The glob is now quoted.

## New findings

### nit

- `MANUAL_TEST_STEPS.md` step 5 hard-codes this session's scratchpad
  (`/tmp/claude-1000/s/836289990101/scratchpad/`) as the backup location.
  - **Failure:** on a machine or session where that folder does not exist, the first `cp` fails, but
    `sed` still applies the break. The restoring `cp` then fails too, so `loadNotes.ts` stays broken.
  - **How I showed it:** I re-ran the steps in a scratch copy with the backup path pointed at a folder
    that does not exist. The `cp` errors are printed, but the break remains.
  - **Why it is only a nit:** the step is optional, `cmp` reports the failure loudly, and the
    orchestrator runs in the session where the folder exists.
  - **Fix:** use `B=$(mktemp)`, or chain the commands with `&&` so nothing runs after a failed backup.

## Re-checked

- **No code changed since round 1.** `git diff --stat HEAD` gives the same five files with the same
  line counts.
- **Steps 1 to 4:** I re-ran all four in the worktree, and each matches its Expect line:
  - Step 1 passes 5 tests.
  - Step 2 passes 49 tests across 7 files.
  - Step 3 prints nothing.
  - Step 4's grep prints nothing and exits 1.
- **`pnpm code-check`:** I did not re-run it this round. It exited 0 in round 1 on the same code, and
  this round changed only the evidence file.
