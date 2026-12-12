# Review 1: node `use-cases`

VERDICT: CHANGES REQUESTED

The code, tests, glossary and hand-off notes are sound. One should-fix is in the acceptance
evidence. The driver script that `MANUAL_TEST_STEPS.md` step 1 runs cannot tell "the Reply starts on
the Assistant's first chunk" apart from "the Reply starts as soon as the Assistant is asked", and
`SUMMARY.md` cites it for a claim it does not show.

## Findings

### should-fix: the manual driver passes under the bug it is meant to rule out

- `.verification/feat-reply-started/use-cases/drive-reply.mts:169-174` (scenario 3) presses Stop at
  `replyRequested`. At that point `sendMessage` has not asked the Assistant yet
  (`sendMessage.ts:268`, `if (!ports.signal.aborted)`), so the run never enters the path where a
  Reply that was asked could wrongly start. This is the same weakness the implementer found and fixed
  in the unit test (red-tests.md, "Note on bug 3"), but the driver was not fixed.
- Probe: in a scratch copy I applied bug 3 from `red.py` (`yield* start()` straight after asking the
  Assistant, before the loop) and ran step 1 as written. It printed `ALL OK`, `exit=0`, and scenario
  3 showed `replyStarted yielded 0 time(s)`. Scenarios 1 and 2 also pass under that bug, because
  `replyStarted` still comes once and in the same place in the event order.
- Failure scenario: a regression that marks every Reply Streaming as soon as the Assistant is asked,
  which would make "Dialing the Assistant…" never show, passes the orchestrator's acceptance run.
  Only the unit tests in step 2 would catch it.
- `SUMMARY.md:34` cites "`manual-run.log`, scenario 3" as evidence for "Stop while Waiting yields no
  `replyStarted`". That log does not show it. `MANUAL_TEST_STEPS.md:31` describes scenario 3 as the
  User pressing Stop while the Reply is Waiting, but the Assistant was never asked.
- Fix: in scenario 3, press Stop only after the silent Assistant has been called. For example, have
  `silentAssistant` print `(the Assistant has been asked)` and resolve a promise that `run` awaits
  before it aborts. It would also help if the fake in scenario 1 printed a line such as
  `(the Assistant sends started)` just before it yields, so the output shows `replyStarted` after
  that line and not before it. Then rerun bug 3 against the driver to confirm it now fails, and
  update `manual-run.log` and `MANUAL_TEST_STEPS.md`.

### nit: a test name promises content that is not there

`packages/use-cases/chat/chatReducerPhases.test.ts:50` names every case "… and applies its content".
The `partFinished` row expects `[]`, so it has no content to apply. Something like "moves a Waiting
Reply to Streaming, keeping its content right" would fit all three rows.

### nit: the docblock gives only one way to become Streaming

`packages/use-cases/chat/conversation.ts:57` says "Streaming from `replyStarted`". The reducer also
moves a Waiting Reply to Streaming on any Part event. The reducer's own docblock already says so;
this one could add "(or its first Part event)".

## Checked and found sound

- **c06e489** is a pure rename: 13 lines in 8 files, each changing `replyStarted` to
  `replyRequested`, with no change in logic. The `conversation.ts` docblock did not name the event on
  this branch, as deviation 1 says.
- **Deviation 3** (`started` handled in `partEvents.from`, returning `[]`, plus `starting()`): the
  behaviour matches Design §3 exactly.
  - `yield* start()` runs first in the loop body, before the `finished` check and before `from`. Any
    chunk therefore starts the Reply: `started`, `finished`, a Part chunk, an unknown Part kind, or
    an unknown chunk type (which reaches `default`).
  - After the first chunk `start()` returns `[]`, and `from("started")` always returns `[]`, so
    every later `started` is ignored, whether the start was explicit or implied.
  - Nothing yields `replyStarted` before a chunk arrives, so Stop while Waiting, a throw and an
    empty stream all go straight to their ending.
  - This keeps `from` exhaustive (`chunk satisfies never`), and later nodes are unaffected. I accept
    the deviation.
- **Never throws** after `replyRequested`: `yield* start()` sits inside the `try`. A throw delivered
  at `replyStarted` ends the Reply as failed (or Stopped, if the signal has aborted), and the
  for-await closes the stream. The test "fails, not throws, …" checks this, and so does
  `record.closed === 1`. Red 5 shows that the test guards it.
- **Reducer**:
  - `streaming()` runs after `changingReply`'s guard, so a Reply that has ended, an unknown
    Conversation or Message, or the User's Message leaves state as the same object.
  - A Waiting Reply becomes Streaming on `replyStarted`, `partStarted`, `textDelta` and
    `partFinished`, even when the content is dropped (`changed ?? reply`).
  - A Reply that is already Streaming with nothing to apply returns `undefined`, so state is the
    same object.
  - `partFinished` now goes through `changingReply`, as the plan requires.
  - Archiving Stops a Waiting Reply.
- **Model**: `phase` is required, and the schema tests reject a missing phase or an unknown one.
  `ReplyPhase` and `replyPhaseSchema` are exported (deviation 2), following the existing pattern.
  Nothing outside the use-cases package builds a `replying` outcome except the fixtures this node
  updated.
- **Glossary**:
  - **Reply** now reads "from the moment it is requested" and names both phases.
  - **Waiting** and **Streaming** are defined as phases of a Reply.
  - The plan's single _Avoid_ list ("pending, queued, connecting; generating") is split sensibly
    between the two entries. "Thinking" stays free.
  - "Dialing" does not appear, so it stays UI copy only.
- **Layers**: the change touches only use-cases, test fixtures and the glossary. It adds no imports
  across layers.
- **Red tests**: I reproduced bugs 2, 4, 8 and 11 in a scratch copy. Each failed exactly the tests
  `red-tests.md` lists and was restored identical.
- **`HANDOFF.md`** gives each later node what it needs:
  - transcript-phases: the outcome shape, the invariant that `status === "replying"` means the last
    Message is a Reply in progress, that a Waiting Reply has no Parts, and the fixture lines it will
    collide with.
  - scripted-start: the chunk's position in the union, and that `sendMessage` already tolerates a
    missing or duplicate `started`.
  - app-journeys: `gatedAssistant` is Waiting until its first chunk, and where Stop while Waiting is
    proved.
- **Test counts**: use-cases went from 133 to 166 (+11 start, +13 phases, +4 schema, +5 in the
  endings lists), and the other packages are unchanged, as `SUMMARY.md` says.
- **`timeout 300 pnpm code-check`** in the worktree: exit 0, no diagnostics. Biome reported "Checked
  211 files … No fixes applied". Test counts were use-cases 166, components 34, adapters 67,
  widgets 39, features 60 and apps/web 33.
- **Manual step 1** run as written: `ALL OK`, `exit=0`, and the output matches `manual-run.log` (but
  see the should-fix above).

I deleted the scratch copy, and none of my processes are left running.
