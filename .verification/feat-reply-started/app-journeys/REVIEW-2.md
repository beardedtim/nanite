# Review 2: node app-journeys

VERDICT: APPROVE

## Review 1 findings

1. **nit: the journey could not tell `started` apart from the first text.** Resolved.
   `startGatedAssistant` (`apps/web/test/assistantFakes.ts`) now has three gates: `start`, `say`
   and `finish`. After `start()` the journey asserts "Assistant is replying…" and the exact text
   `Assistant▍`. I re-applied the mutation in a fresh scratch copy: `chatReducer.ts:156`
   `case "replyStarted"` → `return state;`. "sees the Assistant being dialed until it starts, then
   the Reply stream in" went red (1 failed, 7 passed), with `Expected … Assistant is replying…`
   and `Received: Dialing the Assistant…`. That matches `red-6-started-stays-waiting.log` and red
   run 6 in `red-tests.md`. Because `toHaveTextContent` is exact (probed in round 1),
   `Assistant▍` proves the Reply is Streaming with no text yet.
2. **nit: `gatedAssistant` built its own gate.** Resolved. It now uses `createGate()` and returns
   `release: releasing.open`. Its behaviour is unchanged: the existing "sends a Message with
   Enter…" journey passes.
3. **nit: manual step 3 said Stop was "greyed".** Resolved. The step now reads "the button reads
   'Stop'".
4. **nit: manual step 5 overwrites the evidence.** Accepted as is. It still says so.

## Findings

None new.

## Checked in this round

- **What changed:** I read the whole diff against `feat/reply-started`. `git status` still shows
  only the two files in `apps/web/test/` and the evidence folder. Nothing in `packages/` changed:
  the probe copy's reducer was restored from the worktree's own file.
- **Evidence:** `SUMMARY.md` is updated to match:
  - "Files changed" lists the three gates and `createGate` in `gatedAssistant`.
  - The claim for the dialing journey now covers Streaming with no text, backed by red run 6.
  - Deviation 2 now says three gates.

  The claims match the code.
- **Flakiness:** the whole `apps/web` suite passed 5 runs in a row in the scratch copy (35/35
  each). The new `say` gate adds no timers.
- **`timeout 300 pnpm code-check`** in the worktree exited 0 and printed no diagnostics.

Processes: none left running. The scratch copy was deleted.
