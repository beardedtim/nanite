# Review 2: node `use-cases`

VERDICT: APPROVE

All three findings from review 1 are fixed. I found nothing new.

## Earlier findings

### should-fix (driver passed under bug 3): resolved

- `drive-reply.mts`, scenario 3: `silentAssistant()` now prints `(the Assistant has been asked)` and
  resolves `asked`. `run` presses Stop only once that promise resolves, so the Assistant really has
  been asked when Stop comes.
- Scenario 1: the fake prints `(the Assistant sends started)` just before it yields that chunk.
- I re-ran both in a fresh scratch copy:
  - **Clean code**: `ALL OK`, `exit=0`. In scenario 1, `(the Assistant sends started)` comes before
    the `replyStarted` line. In scenario 3, `(the Assistant has been asked)` is printed and there is
    no `replyStarted`. The output is identical to `manual-run.log`.
  - **Bug 3 applied** (`yield* start()` straight after asking the Assistant): `exit=1` and
    `1 scenario(s) failed`. Scenario 3 prints `MISMATCH` with
    `messageSent → replyRequested → replyStarted → replyStopped`. In scenario 1, `replyStarted` now
    comes before `(the Assistant sends started)`. This matches `red-3-driver.log`.
- The evidence files are updated to match:
  - `MANUAL_TEST_STEPS.md` step 1 describes the new lines and their order, and says what bug 3 looks
    like.
  - `SUMMARY.md:34` now cites `red-3-driver.log` and claims only what the driver shows.
  - `red-tests.md` records the driver run.
- One limit, not a finding: in scenario 1 the driver checks the order of the two lines only by eye.
  Its automatic check would not fail on that order. The step's **Expect** spells the order out, and
  scenario 3 fails automatically under the bug, so the acceptance run now catches the regression.

### nit (test name): resolved

`chatReducerPhases.test.ts:50` now reads "%s moves a Waiting Reply to Streaming, keeping its content
right".

### nit (docblock): resolved

`conversation.ts:57-58` now reads "Streaming from `replyStarted` (or its first Part event)".

## Anything else changed

- Since round 1, `conversation.ts` and `chatReducerPhases.test.ts` changed only as above.
- `sendMessage.ts` has a newer modification time, from the bug-3 run against the driver, but its
  content is unchanged. The loop and `starting()` are as reviewed, and the diff stat is the same
  (38 lines).
- No other source, test or glossary file changed.

## Checks run

- `timeout 300 pnpm code-check` in the worktree: exit 0, no diagnostics. Biome reported "Checked 211
  files … No fixes applied". Test counts were use-cases 166, components 34, adapters 67, widgets 39,
  features 60 and apps/web 33. These match `code-check.log`.
- Everything review 1 found sound still holds:
  - Deviation 3 behaves exactly as Design §3 says.
  - The never-throws guarantee holds.
  - The reducer moves a Waiting Reply to Streaming and leaves Replies it should not touch alone.
  - The glossary wording matches the plan.
  - `HANDOFF.md` is complete.

I deleted the scratch copy, and none of my processes are left running.
