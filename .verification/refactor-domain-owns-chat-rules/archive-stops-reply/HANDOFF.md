# Hand-off: archive-stops-reply

## For `prepare-message`

- In `apps/web/src/state/useConversationsState.ts`, `archive` is now final per the plan's target
  design: it folds `archiveConversation(...)` first, then calls `stop(id)`, with the comment "The
  reducer has already Stopped the Reply; this ends the Assistant's stream." Its JSDoc on
  `ConversationsStore.archive` is "Archives the Conversation, which Stops any Reply in progress."
  Leave both as they are when you rewrite `send` and the imports; `archive` still needs `fold` and `stop`.
- `.docs/GLOSSARY.md`: **Archived** and **Stopped** now carry the plan's wording. Add **Refused**
  after **Message** without touching those two.
