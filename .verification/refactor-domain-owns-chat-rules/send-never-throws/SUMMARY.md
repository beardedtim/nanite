# Summary: send-never-throws (plan step 3)

## Files changed

- `packages/use-cases/chat/sendMessage.ts`: the `try` now starts at `yield replyStarted` (with the
  `signal.aborted` check inside it); closing events are yielded one at a time, each in its own
  `try`; the outcome chain is the private `outcomeOf` (with a private `type Ending`) above the first
  export; doc comment gains the "Never throws…" and "Stop a Reply only through `signal`…"
  paragraphs, and keeps "Throws, before yielding anything, if the clock or ID ports fail". Input is
  still `{ conversation, text }` with clock and ID ports, and it still refuses.
- `packages/use-cases/chat/sendMessageFailure.test.ts`: 4 new tests.
- `packages/use-cases/chat/sendMessageStop.test.ts`: 1 new test.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| Four of the five new tests were red before the change; "…mid-Part" was already green | `before-change.log` |
| Each new test goes red under its break; the source was restored byte-identical | `red-tests.md` |
| The `sendMessage*` suites pass 5 runs in a row (37 tests) | `repeat-runs.log` |
| No existing `sendMessage*` test changed (only additions) | `MANUAL_TEST_STEPS.md` step 4 (`git diff` shows no removed lines) |
| `pnpm code-check` exits 0 with no diagnostics | `code-check.log` |
| `@nanite/use-cases` tests: 119 before (`../00-baseline.log`), 124 after | `code-check.log` |

## Deviations

- The `signal` port's doc becomes "Aborting it Stops the Reply. The only way to Stop one.", taken
  from the plan's target sketch, a step early.
- The closing-events union is named as a private `type Ending` so `outcomeOf` can take it; the plan
  sketch wrote it inline.

## Unverified

None.
