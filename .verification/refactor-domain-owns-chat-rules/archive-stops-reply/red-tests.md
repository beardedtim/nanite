# Red tests: archive-stops-reply

Each break was applied to a copy-backed `packages/use-cases/chat/chatReducer.ts`, the test file was run with
`timeout 300 pnpm --filter @nanite/use-cases exec vitest run chat/chatReducerEndings.test.ts`, then the file
was restored from the backup and `cmp` against the backup printed nothing (exit 0).

## 1. A Reply that has ended is kept as it is

- **Break:** in `stoppingReply`, drop the `outcome.state === "replying"` check
  (`return message.role === "assistant" ? … : message`).
- **Red:** "archives a Conversation, keeping its Messages and any Reply that has ended". Full log: `red-1.log`.

  ```
  × archives a Conversation, keeping its Messages and any Reply that has ended
  -         "state": "finished",
  +         "state": "stopped",
  Tests  1 failed | 21 passed (22)
  ```

- **Restore:** `cmp` identical.

## 2. Archiving Stops a Reply in progress, and the Reply's late events change nothing

- **Break:** replace `messages: conversation.messages.map(stoppingReply),` with
  `messages: conversation.messages,`.
- **Red:** "Stops a Reply in progress when its Conversation is Archived, keeping what it said" and
  "ignores a Reply's late Parts and ending once its Conversation is Archived". Full log: `red-2.log`.

  ```
  × Stops a Reply in progress when its Conversation is Archived, keeping what it said
  -         "state": "stopped",
  +         "state": "replying",
  × ignores a Reply's late Parts and ending once its Conversation is Archived
  -         "state": "stopped",
  +         "error": "Could not reply.",
  +         "state": "failed",
  -           "text": "A framework",
  +           "text": "A framework, more",
  Tests  2 failed | 20 passed (22)
  ```

- **Restore:** `cmp` identical.

## Step 2: the app's `archive`

No test added or changed. No screen exposes Archive, so the app has no seam to test it at; the reducer
tests above are the evidence for the behaviour. The app's change is only the reordering (fold, then
`stop`) and its comments; see `MANUAL_TEST_STEPS.md` step 2.
