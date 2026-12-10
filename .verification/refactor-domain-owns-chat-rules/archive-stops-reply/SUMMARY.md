# Summary: archive-stops-reply (plan steps 1 and 2)

## Files changed

- `packages/use-cases/chat/chatReducer.ts`: `type Message` import; private `stoppingReply`;
  `conversationArchived` Stops any Reply in progress and makes the Conversation idle; header comment.
- `packages/use-cases/chat/archiveConversation.ts`: doc comment (Archiving Stops any Reply in progress).
- `packages/use-cases/chat/chatReducerEndings.test.ts`: `describe("archiving")`: one test rewritten,
  one replaced, one added.
- `apps/web/src/state/useConversationsState.ts`: `archive` folds first, then calls `stop(id)`; its
  JSDoc and comment.
- `.docs/GLOSSARY.md`: **Archived** and **Stopped**.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| Archiving keeps a Reply that has ended as it is | `red-tests.md` §1, `red-1.log` |
| Archiving Stops a Reply in progress, keeping its text, and the Conversation becomes idle | `red-tests.md` §2, `red-2.log` |
| A Reply's late Parts and ending change nothing once its Conversation is Archived | `red-tests.md` §2, `red-2.log` |
| The app's `archive` folds first, then aborts | `MANUAL_TEST_STEPS.md` step 2 |
| `pnpm code-check` is green | `code-check.log` |

Test counts, `@nanite/use-cases`: 119 before, 120 after (one test added; one rewritten, one replaced).
No other package's tests changed.

## Deviations

None.

## Unverified

- The app's `archive` is not covered by an app test.
