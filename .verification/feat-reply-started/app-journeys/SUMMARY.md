# Summary: node app-journeys

## Files changed

- `apps/web/test/assistantFakes.ts`: a private `createGate()` helper, now also used by
  `gatedAssistant`, and `startGatedAssistant(before, after)`, after `gatedAssistant`. It holds
  `started` back until `start()`, says nothing more until `say()`, then says `before`, and holds the
  rest until `finish()`.
- `apps/web/test/talking-to-the-assistant.test.tsx`: two new journeys, and a comment on the existing
  status assertion.

## Claims

| Claim | Evidence |
| ----- | -------- |
| The User sends, sees "Dialing the Assistant…" with an empty Assistant Message and no cursor. After `start()` the Reply is Streaming with no text: "Assistant is replying…" and the article's exact text `Assistant▍`. After `say()` the text streams in with the cursor, and after `finish()` it finishes. No timers raced. | Test "sees the Assistant being dialed until it starts, then the Reply stream in"; `repeat-runs.log`; red runs 1–3 and 6 in `red-tests.md` (6: the reducer ignoring `replyStarted` now fails the journey) |
| Stop while waiting (`[{ hang: true }]`, Stop after `pastStopGuardMs`) ends in a Stopped Reply with no text, and the status line empties. | Test "Stops a Reply while it waits for the Assistant, leaving it with no text"; red runs 1, 4, 5 |
| The existing status assertion matches the phase at that moment: `gatedAssistant` sends text before its gate, which starts the Reply, so it is Streaming and "Assistant is replying…" is right. | Passes in `repeat-runs.log`; red run 3 makes it fail when the Streaming text changes |
| `apps/web` tests: 33 before, 35 after, all passing, 5 runs in a row. | Baseline run (33 passed) in this session; `repeat-runs.log` |
| The running app shows "Dialing the Assistant…" with no cursor for about 300 ms (28 ms → 328 ms after Send), then "Assistant is replying…" with the cursor. | `record.log` (MutationObserver log), `02-dialing.png`, `03-streaming.png`, `04-finished.png`, `flow.webm` |
| `pnpm code-check` exits 0 with no diagnostics. | `code-check.log` |

## Deviations

1. **The existing status assertion is unchanged.** The node asks to update it "so it matches the
   phase at that moment". At that moment the Reply is Streaming (its first chunk started it), so
   "Assistant is replying…" already matches; I added a comment saying why instead of changing it.
2. **`startGatedAssistant` has three gates**, `start()`, `say()` and `finish()`, not one. With one
   gate the Reply would stream and finish in a single tick, so the Streaming phase could not be
   asserted without racing. The gate after `started` (added from review 1) makes Streaming with no
   text observable, so the journey proves `started` alone moves the Reply out of Waiting.
3. **Red runs put a bug in `packages/`** for the length of one test run each (the behaviour lives
   there), restored byte-identical and checked with `cmp`. No change in `packages/` or
   `apps/web/src` remains.

## Unverified

- What a screen reader announces when the status changes; only the `role="status"` text is checked.
- Stop while waiting in the running app (it cannot be done by hand: the echo's 300 ms wait is below
  Stop's 400 ms guard); it is covered by the app test only.
