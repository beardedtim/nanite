# Review: step 2, round 1 (scripted Assistant adapter)

VERDICT: CHANGES REQUESTED

Both should-fix items are small: a two-line guard in the source, and a formatting fix to SUMMARY.md
so that `pnpm code-check` passes. Everything else is sound.

## `pnpm code-check`

Run unpiped on the current working tree: **exit 1**. `prettier --check` fails on
`.verification/feat-chat/step-2/SUMMARY.md` (the Claims table isn't padded). `check:lint`,
`check:types` and the adapters tests all pass when run on their own (exit 0, adapters 62/62). The
implementer's `code-check.log` (exit=0, 19:12:22) was taken before SUMMARY.md was written
(19:12:29), so the claim "`pnpm code-check` exits 0" doesn't hold for the tree as it is now.

## Findings

### should-fix

1. **`packages/adapters/memory/scriptedAssistant.ts:19-44`: `sleep` and `hangUntilAborted` add an
   abort listener without first checking `signal.aborted`.** A listener added to a signal that has
   already aborted never fires. `emit` re-checks the signal after every `yield`, but nothing checks
   it between a `wait` finishing and the next step starting. If the abort lands in that window
   (after the wait's timer fires, before its continuation runs), problems follow:
   - a following `hang` never settles;
   - a following `wait` runs its full length, with its timer still pending.

   Reproduced in a scratch copy. With fake timers I fired the timer with a sync
   `vi.advanceTimersByTime(10)`, then called `controller.abort()` straight away:
   - `[{wait:10},{hang:true}]`: the pending `next()` was still unsettled 1000 ms after the abort;
   - `[{wait:10},{wait:1000},{say:"x"}]`: still unsettled 10 ms after the abort, with
     `getTimerCount() === 1`.

   With real timers the window is a single microtask checkpoint, so only an abort issued from a
   microtask can hit it. `sendMessage`'s `untilAborted` still Stops promptly, so the User would see
   nothing. But the adapter breaks its own documented promise ("ends the stream promptly, even
   during a `wait` or a `hang`") and leaves a stuck generator or timer behind. App tests that
   combine fake timers with an abort (step 6) are the likeliest way to hit it.

   Fix: `if (signal.aborted) { reject(signal.reason); return; }` at the top of both promise
   executors, or `signal.throwIfAborted()` at the top of `playStep`. Add a test.

2. **`.verification/feat-chat/step-2/SUMMARY.md`: Prettier formatting makes `pnpm code-check`
   fail** (see above). Run `prettier --write` on it and re-run `code-check`, so the evidence
   matches the tree.

### nit

3. `scriptedAssistant.ts:10`: `.finite()` is a deprecated no-op in zod 4.6.7, since `z.number()`
   already rejects ±Infinity. Separately, a `wait` above 2^31−1 ms overflows `setTimeout` and fires
   at once. A `.max(2_147_483_647)` would be more honest than `.finite()`, though for a test fake
   neither matters much.
4. `scriptedAssistant.ts:51`: `chunkSize` slices by UTF-16 code units, so an emoji can be split
   across two deltas. A Markdown renderer would then briefly show a lone surrogate. The joined text
   is still correct. Harmless for a fake; at most worth a doc line.
5. `scriptedAssistant.ts:164`: `script(messages)` runs eagerly in `reply()`, outside the generator,
   so a script that throws makes `reply()` throw synchronously. Parse errors, by contrast, reject
   the iteration. Both are allowed by the port doc, and `sendMessage` catches both (it calls
   `reply` inside its `try`), so this is only an inconsistency.
6. `echoScript.test.ts:79`: `next.then(..., undefined)` leaves a rejection unhandled if that test
   regresses. Use the `watch` helper from the timing test, or pass a rejection handler.

## Checked and fine

- **Consumption by `sendMessage`.** End to end in scratch, with the real `sendMessage` and this
  adapter:
  - `say`, then `hang`, then abort gives `partStarted, textDelta, partFinished, replyStopped`;
  - `say`, then `fail` gives `partStarted, textDelta, partFinished, replyFailed` (`sendMessage`
    closes the Part `fail` left open);
  - `say`, `wait`, `say` gives one Part with two deltas, then `replyFinished`.

  Rejecting with `signal.reason` is right: `sendMessage` decides "Stopped" from the signal alone,
  and its `next.catch` swallows the losing rejection. One Part per Reply suits the reducer's
  numbering.

- **Abort promptness with real timers.** An echo with 1000 ms waits, aborted at 30 ms, ended in
  31 ms with `AbortError`. Between deltas, `emit`'s post-yield `throwIfAborted` ends the stream on
  the next `next()`. An abort that comes before `reply()` throws `signal.reason` before anything is
  said.
- **Leaks.** `sleep` clears its timer and removes its listener on both paths, and the tests prove
  it (`getTimerCount`, recorded listeners). The listener of a `hang` that is abandoned without an
  abort is documented, and it sits on a per-Reply signal.
- **Generator `return()`.** At a `yield` it completes at once and leaves nothing pending: no timer
  or listener exists while the generator is suspended at a yield. Called while a `next()` is
  pending in a wait or hang, it queues behind it. That is fine for `sendMessage`, which only
  closes after an abort, and the abort rejects the pending wait or hang.
- **Echo.** The lookbehind split keeps all whitespace. A message with leading spaces, headings,
  lists, a fenced code block and a trailing space came back byte-exact. Only the last User Message
  is used, its text Parts are joined with a blank line, and an empty result says nothing.
- **Fake timers.** TESTING.md bans only `vi.mock` / `vi.doMock` / `vi.spyOn`, so fake timers are
  allowed. The source uses the global `setTimeout`/`clearTimeout`, so fake and real timers run the
  same code. The real-timer path is covered by `{ wait: 0 }` in the main suite and by my probe.
  `recordingSignal` is a recording fake at the port seam, not a spy.
- **zod.** Strict-object union with a clear error, validated before anything is said. Sensible for
  a fake that tests hand-write.
- **Architecture.** Type-only `@nanite/use-cases` import. `zod` is a catalog dependency. Exports go
  through `index.ts`. No React.
- **Scope.** Matches the plan's step 2 (chunking, abort, failure and hang are all tested). The
  extra exports `echoScriptWith` and `echoWaitMs` are reasonable for step 6 app tests. Every
  deviation is justified.
- **Red tests.** I reproduced 3 of the 17 in a scratch copy, and each failed with the recorded
  output:
  - "abort between deltas" (dropping `throwIfAborted` in `emit`): "promise resolved … instead of
    rejecting";
  - "abort during wait clears timer" (dropping `clearTimeout`): "expected 1 to be +0";
  - "echo keeps whitespace" (`wordStart` → `/\s+/u`): mismatched deltas.

  The repeat-runs log shows 5 runs, all 28/28.
