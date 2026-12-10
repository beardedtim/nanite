# Manual test steps: archive-stops-reply

Setup: in a checkout of `refactor/domain-owns-chat-rules` with this node merged, run `pnpm install`.
Run every command from the repo root. No dev server is needed: no screen exposes Archive, so these
steps drive the real reducer through its test file and read the app's diff.

1. Run the reducer's archiving tests:
   `timeout 300 pnpm --filter @nanite/use-cases exec vitest run chat/chatReducerEndings.test.ts --reporter=verbose`
   **Expect:** exit code 0, `Tests  22 passed (22)`, and under `archiving` these five tests listed
   with a check mark:
   - "archives a Conversation, keeping its Messages and any Reply that has ended"
   - "Stops a Reply in progress when its Conversation is Archived, keeping what it said"
   - "ignores a Reply's late Parts and ending once its Conversation is Archived"
   - "unarchives a Conversation so it takes Messages again"
   - "archives a Conversation it has not seen"

2. Show the app's `archive` change:
   `git diff 9d35fc3 -- apps/web/src/state/useConversationsState.ts`
   **Expect:** only two changes: the JSDoc of `archive` reads "Archives the Conversation, which Stops
   any Reply in progress.", and in the `archive` callback
   `fold(archiveConversation({ conversationId: id }))` now comes before `stop(id)`, with the comment
   "The reducer has already Stopped the Reply; this ends the Assistant's stream." between them.

3. Check the glossary:
   `grep -nE 'Archiving a \*\*Conversation\*\* Stops|directly or by Archiving' .docs/GLOSSARY.md`
   **Expect:** two lines printed (in **Archived** and **Stopped**), exit code 0.

Not covered by hand: Archive in the running app, since no screen exposes it.
