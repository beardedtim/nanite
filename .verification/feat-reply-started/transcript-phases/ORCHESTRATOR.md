# Orchestrator acceptance: node `transcript-phases`

Run by the orchestrator in `.worktrees/transcript-phases`, after review 1 (APPROVE, four nits:
the missing hand-off note is written into the plan's hand-off notes by the orchestrator; the
others go to the plan's follow-ups).

## Manual test steps

Setup: as written, except that the dev-server log went to the session scratchpad instead of
`/tmp/dev.log` (the reviewer's nit: a shared path). Port 5201.

1. Transcript tests: PASS. `Tests  12 passed (12)`, including the three named tests.
2. Features tests: PASS. `Tests  60 passed (60)`.
3. and 4. Run through step 5's script, which drives the same actions in the real app on port
   5201 (not by hand in a browser). PASS. I opened `02-streaming.png`: "word1", the `▍` cursor,
   "Assistant is replying…", and Stop. I opened `03-finished.png`: all 60 words, no cursor, an
   empty status line, and Send.
5. `record.mjs`: PASS. Printed
   `status texts seen: ["","Dialing the Assistant…","Assistant is replying…",""]`.

The dev server was stopped by its process group. `curl` on 5201 then failed (exit 7).

## Own break

The waiting copy in `Transcript.tsx` was changed to "Assistant is replying…".
`says it is dialing the Assistant while a Reply waits, then that it is replying` went red
(1 failed | 11 passed). Restored from backup; `cmp` identical.

## Diff and check

Read `Transcript.tsx`, `TranscriptContext.ts` and `Chat.tsx` in full against the feature branch.
They match Design §7–9.

`pnpm code-check`: exit 0, no diagnostics; widgets 41 (`orchestrator-code-check.log`).
