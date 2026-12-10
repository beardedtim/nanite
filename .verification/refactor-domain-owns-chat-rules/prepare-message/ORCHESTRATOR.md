# Orchestrator acceptance: prepare-message

I ran every step myself. Steps 1–4 used a copy of `record.mjs` against a dev server on 5203; that
copy wrote its screenshots to `orchestrator/`. Raw output is in `orchestrator/record-output.log` and
`orchestrator/cmd-steps.log`.

- Step 1: PASS. The Message box is `""` after the send; the Reply reads "Hello there" and finishes
  (`orchestrator/01-sent-and-finished.png`).
- Step 2: PASS. The Reply ends at "… word24" with "Stopped", and Send is back. I opened
  `orchestrator/02-stopped.png`.
- Step 3: PASS. User Messages went from 2 to 2, and the Message box holds `"   "`.
- Step 4: PASS. User Messages went from 2 to 3, the Message box holds "Second try", and Stop is
  showing. I opened `orchestrator/04-double-send.png`.
- Step 5: PASS. Exit 0, 10 passed.
- Step 6: PASS. Exit 0, 4 files, 30 tests passed.
- Step 7: PASS. Exit 0, 33 passed; `apps/web/test` is unchanged.
- Step 8: PASS. No matches, exit 1.
- Step 9: PASS. Only `prepareMessage.ts:10` and `:67` match, and `index.ts` has 0 matches.
- Step 10: PASS. `PROBE results=[true,false] userMessages=1 assistantReplyCalls=1`, `vitest exit=0`,
  the worktree is unchanged, and no `zz-*` file is left behind.

## Own break

In `sendMessage.ts`, gave the Assistant `[...conversation.messages]` without the new Message. "gives
the Assistant the whole Conversation, ending with the new Message, and the signal" went red. The file
was restored and `cmp` confirmed it byte-identical.

## Diff

Read the whole diff against the node's base (3ec5a67). It matches plan steps 4 and 5 and the
hand-offs. `sendRefusal` is private, and `createdAt` appears only on `replyStarted`. In the app, the
event handling is now `drain(events, fold).finally(...)` with no `catch`.
