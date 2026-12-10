# Hand-off: prepare-message

## For `notes-pipe`

- `apps/web/src/state/drain.ts` exports
  `drain<Event, Result>(events: AsyncGenerator<Event, Result>, fold: (event: Event) => void): Promise<Result>`.
  It folds every event, then resolves the generator's return value, and has no `catch`. Import it as
  `import { drain } from "./drain";` and make `runNow` `drain(start(), dispatch)`; delete
  `useNotesState.ts`'s local `drain` and `Dispatch` type.
- `useConversationsState.ts` already uses it: `void drain(events, fold).finally(...)`. Do not change
  that file.
- `.docs/ARCHITECTURE.md`, "Shape of a use-case": the bullet about async generators now reads, in
  order, the `askAssistant` code block, then the unchanged "Callers cancel by calling `return()`…"
  paragraph, then the new "When the caller must know at once whether an action was accepted…"
  ("Synchronous acceptance") paragraph, all indented two spaces inside that bullet. Your
  "Cancelling" paragraph replaces the "Callers cancel…" one in place; put "Never throws" next to
  them (the plan puts all three after the code block). "Event flow" item 3 already has the
  `prepare…` clause; leave it.
- `replyFailedMessage` is still exported from `@nanite/use-cases` (the app test uses it), but the
  app's `src/` no longer imports it.
