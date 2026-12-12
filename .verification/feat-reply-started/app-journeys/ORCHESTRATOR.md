# Orchestrator acceptance: node `app-journeys`

Run by the orchestrator in `.worktrees/app-journeys`, after review 2 (APPROVE). Review 1's nits
1–3 were fixed in round 2; nit 4 (step 5 rewrites the evidence) was accepted as is.

## Manual test steps

Setup as written, on port 5202.

1. Journey tests: PASS. `Tests  8 passed (8)`, including both new journeys.
2. apps/web suite: PASS. `Test Files  7 passed (7)`, `Tests  35 passed (35)`.
3. and 4. Run through step 5's script in the real app, not by hand in a browser. PASS. I opened
   the three screenshots:
   - `02-dialing.png`: an empty "Assistant" Message, no cursor, "Dialing the Assistant…" and Stop.
   - `03-streaming.png`: "word1 word2", the `▍` cursor, "Assistant is replying…" and Stop.
   - `04-finished.png`: all 60 words, no cursor, an empty status line and Send.
5. `record.mjs`: PASS. `cursors while dialing: 0`. Status texts in order: `""`, "Dialing the
   Assistant…" at 31 ms with no cursor, "Assistant is replying…" at 329 ms with the cursor, then
   `""` at 2702 ms.

The dev server was stopped by its process group; `curl` on 5202 then failed (exit 7).

## Own break

`Transcript.tsx`: the empty-Reply cursor was keyed on `inProgress` instead of `streaming`, so a
Waiting Reply got a cursor. "sees the Assistant being dialed until it starts, then the Reply
stream in" went red (1 failed | 7 passed). Restored from backup; `cmp` identical.

## Diff and check

Read both test files in full against the feature branch. `pnpm code-check`: exit 0, no
diagnostics; apps/web 35 (`orchestrator-code-check.log`).
