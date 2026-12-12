# Review 1: node app-journeys

VERDICT: APPROVE

## Findings

No blockers and no should-fix findings.

### nit

1. **`apps/web/test/assistantFakes.ts:57-61`: the journey cannot tell the `started` chunk apart
   from the first text.** `startGatedAssistant` yields `started`, `partStarted` and `textDelta` in
   the same tick after `start()`, so the journey only ever sees Waiting, then Streaming with text.
   It never sees the state a real provider produces between `message_start` and the first token:
   Streaming, cursor shown, no text yet.
   Probe: in a scratch copy I changed `chatReducer.ts:156` (`case "replyStarted"`) to
   `return state;`, so the reducer ignores `replyStarted`. All 8 journeys in
   `talking-to-the-assistant.test.tsx` still passed. In the running app with a real provider,
   "Dialing the Assistant…" would then stay up until the first token. The use-case reducer tests
   own that behaviour, and the node follows the plan's wording ("release the gate, and the Reply
   streams in"), so this does not block.
   Cheap tightening: after `yield { type: "started" }`, await `finishing.opened` before any text.
   After `start()`, the journey would then assert "Assistant is replying…", the cursor, and
   `toHaveTextContent("Assistant▍")`. The existing `gatedAssistant` journey already covers partial
   text.
2. **`apps/web/test/assistantFakes.ts:5-12`: `createGate()` is new, but `gatedAssistant`
   (lines 31-46) still builds its gate by hand.** Two ways to write the same thing in one file.
   Either use `createGate` in both or in neither.
3. **`MANUAL_TEST_STEPS.md` step 3: "the button reads 'Stop' (greyed for a moment)".** The Stop
   button is never disabled (`Composer.tsx` renders it with no `disabled` or `aria-disabled`). The
   grey in `02-dialing.png` is the button changing style from Send to Stop. A tester could read
   "greyed" as "disabled" and think Stop is unavailable while Waiting. Suggest: "the button reads
   'Stop'".
4. **`MANUAL_TEST_STEPS.md` step 5** rewrites the evidence screenshots and `flow.webm` in place. It
   says so, which is fine, but a tester re-running it overwrites the evidence this review checked.

## Checked and found sound

- **Scope:** `git status` in the worktree shows only `apps/web/test/assistantFakes.ts`,
  `apps/web/test/talking-to-the-assistant.test.tsx` and the evidence folder. Nothing in
  `packages/` or `apps/web/src` is changed (deviation 3 holds).
- **Plan, Tests: apps:**
  - `startGatedAssistant` comes after `gatedAssistant`, and holds `started` back until `start()`.
  - The journey sees "Dialing the Assistant…" with an empty Assistant article and no cursor, then
    `start()` lets the Reply stream in with "Assistant is replying…" and the cursor, then
    `finish()` ends it. It uses no timers.
  - Stop while Waiting uses `createScriptedAssistant(() => [{ hang: true }])`, checks "Dialing" is
    shown, waits `pastStopGuardMs`, presses Stop, and ends as a Stopped Reply whose whole text is
    `AssistantStopped`.
- **Deviations:**
  1. The status assertion was left as it was, which is correct. `gatedAssistant` sends text before
     its gate, so the Reply is Streaming when the assertion runs. Red run 3 shows it still guards
     the Streaming copy.
  2. The two gates are needed. With one gate the Streaming phase can't be asserted without racing
     timers.
  3. The red runs that touched `packages/` were restored, as `git status` shows.
- **`toHaveTextContent` is exact in this version (Vitest 5.1.2).** I probed it in a scratch copy:
  - `toHaveTextContent("Assistant")` fails on `AssistantStopped`.
  - `toHaveTextContent("")` fails on non-empty text.
  - `toHaveTextContent("AssistantStopped")` passes across child elements.
  - `toMatchTextContent("Assistant")` passes on `AssistantStopped` (partial).

  So the "no text" assertions (`"Assistant"`, `"AssistantStopped"`) and the empty-status
  assertions are real checks.
- **TESTING.md:** both journeys go through `renderApp()` (via `openAssistant`). Only the
  `AssistantApi` adapter behind the port is faked. Assertions use roles, accessible names and
  visible text (the cursor `▍` is visible text). There are no spies, mocks or testids.
- **Red tests:** I re-ran all five entries of `red.sh` in a scratch copy, not just three. Each one
  failed the tests it names and was restored byte-identical.
- **Flakiness:** the whole `apps/web` suite passed 5 runs in a row (35/35). Two
  `talking-to-the-assistant` runs (8/8) and one full suite run (35/35) also passed at the same
  time, under load. The Stop-while-Waiting journey uses the same `pastStopGuardMs` pattern as the
  existing Stop journey, and its wait starts only after Stop is already shown.
- **Running app (port 5212, scratch copy of `record.mjs`):** the status went `""` →
  `"Dialing the Assistant…"` (28 ms, no cursor) → `"Assistant is replying…"` (327 ms, cursor) →
  `""`, matching `record.log`. The dev server was stopped, and `curl` on the port fails.
- **Screenshots:** I opened all four.
  - `01-before-send.png` shows "Ask the Assistant anything." and Send.
  - `02-dialing.png` shows an empty Assistant Message, "Dialing the Assistant…", no cursor and
    Stop.
  - `03-streaming.png` shows "word1", the cursor and "Assistant is replying…".
  - `04-finished.png` shows all 60 words, no cursor, an empty status and Send.
- **SUMMARY.md** claims only what its evidence shows. The Unverified section is honest about
  screen readers and the manual Stop while Waiting.
- **Manual test steps:**
  - Steps 1 and 2 give the counts I got (8 and 35).
  - Steps 3 and 4 match the app's copy and timings.
  - Stop while Waiting can't be done by hand (300 ms is below the 400 ms guard). That is stated,
    and step 1's test covers it.
- **HANDOFF.md:** none, and none is needed, because this is the last node.
- **`timeout 300 pnpm code-check`** in the worktree exited 0 and printed no diagnostics.

Processes: none left running. The dev server on 5212 was stopped, and the scratch copy was deleted.
