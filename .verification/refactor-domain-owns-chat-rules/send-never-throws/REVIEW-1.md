# Review 1: send-never-throws

VERDICT: APPROVE

## Findings

### Blocker

None.

### Should-fix

None.

### Nit

- `MANUAL_TEST_STEPS.md` step 1 **Expect** says "four tests pass". Vitest actually prints
  `Tests  4 passed | 4 skipped (8)`, and step 2 prints `1 passed | 8 skipped (9)`. A tester
  matching the wording strictly could pause over the "skipped" count. Possible fix: quote the
  printed line.
- `packages/use-cases/chat/sendMessage.ts:235-243`: the doc comment does not say that a `throw()`
  delivered at `messageSent` still propagates. The plan's "never throws" section says this is
  "documented". "Never throws once `replyStarted` is yielded" implies it, and the plan's own target
  doc comment leaves it out too, so the code is faithful to the sketch.

## Checked and sound

- **Scope against the DAG row and plan step 3.** Only `sendMessage.ts`,
  `sendMessageFailure.test.ts` and `sendMessageStop.test.ts` changed. The `try` starts at
  `yield replyStarted`, and the `signal.aborted` check is inside it. Closing events are yielded one
  at a time, each inside its own `try`. `outcomeOf` is private, sits above the first export, and
  its chain is unchanged (finished, aborted, threw, cut off). The input is still
  `{ conversation, text }` with clock and ID ports. The refusal and the "Throws, before yielding
  anything…" line stay for `prepare-message`. Nothing that belongs to another node was touched (no
  `.docs`, no `apps` diff).
- **Deviations.** The named private `type Ending` and the early `signal` doc wording are both
  harmless. Both match the plan's target and keep `prepare-message` possible.
- **Correctness, probed in a scratch copy (since deleted).** Each probe passed:
  - A `throw()` at `messageSent` still rejects, as designed.
  - A `throw()` queued while the stream's `next()` is pending lands at the next yield. Open Parts
    are closed, the Reply ends with `replyFailed`, and the Assistant's stream is closed
    (`record.closed === 1`).
  - A `throw()` at `replyStarted` with a signal that was already aborted ends the Reply as Stopped,
    and the Assistant is never called.
  - Three throws in a row at the closing yields still return the outcome.
- **Tests.** All five follow the plan's table and use only the generator protocol and the
  `testChat.ts` helpers. No existing `sendMessage*` test line changed: `git diff main` shows 0
  removed lines.
- **Red tests.** I reproduced B1, B3 and B4. Each turned the claimed tests red: B1 one test, B3 two,
  B4 two. The source was restored byte-identical each time.
- **Manual steps 1 to 4.** I ran all four in the worktree. Each gave its expected result, including
  `Test Files 4 passed (4)` and `Tests 37 passed (37)`.
- **HANDOFF.md.** It covers what `prepare-message` needs: where the `replyStarted` yield and the
  abort check must stay, the per-event `try`, the narrowing of the return type with the
  `sendMessageCleanup.test.ts` type break, and which doc lines to drop and which to keep.
- **SUMMARY.md.** Every claim is backed by its evidence file. There are no screenshots, since the
  node has no UI.
- **`timeout 300 pnpm code-check`** (run unpiped in the worktree) exited 0. Biome, the type check
  and the tests printed no diagnostics. `@nanite/use-cases` now has 124 tests.
