# Step 1: Chat domain (`packages/use-cases/chat/`)

## Files

New:

- `packages/use-cases/chat/conversation.ts`: zod schemas for Part (a union on `kind`, only `text`
  for now), ReplyOutcome, User/Assistant Message, Conversation, with inferred types, plus
  `emptyConversation`.
- `packages/use-cases/chat/ports.ts`: `AssistantApi`, `ReplyChunk`.
- `packages/use-cases/chat/events.ts`: `ChatEvent`.
- `packages/use-cases/chat/chatReducer.ts`: `ChatState` (`ReadonlyMap` of ID to Conversation),
  `initialChatState`, `conversationIn`, `chatReducer` (exhaustive over events and Part kinds).
- `packages/use-cases/chat/sendMessage.ts`: the `sendMessage` async generator, plus
  `replyFailedMessage` / `replyCutOffMessage`.
- `packages/use-cases/chat/archiveConversation.ts`: `archiveConversation` / `unarchiveConversation`.
- `packages/use-cases/chat/testChat.ts`: test fixtures and the inline fake `AssistantApi` (not
  exported).
- Tests: `conversation.test.ts`, `chatReducer.test.ts`, `chatReducerEndings.test.ts`,
  `sendMessage.test.ts`, `sendMessageStop.test.ts`, `sendMessageFailure.test.ts`,
  `sendMessageCleanup.test.ts` (round 2),
  `archiveConversation.test.ts`.
- `packages/use-cases/system/testPorts.ts`: the generic test helpers, moved from
  `notes/testPorts.ts`.

Changed:

- `packages/use-cases/index.ts`: exports the Chat public surface.
- `packages/use-cases/notes/testPorts.ts` and five notes tests: import the generic helpers from
  `system/testPorts.ts`. The notes tests themselves are unchanged.

## Claims and evidence

| Claim                                                                                                                                                                 | Evidence                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `pnpm code-check` exits 0, with no warnings or infos                                                                                                                  | `code-check.log` (last line `exit=0`)                          |
| use-cases tests: 44 before, 119 after (75 chat tests after review round 2, notes still 44, all passing)                                                               | `../00-baseline.log`, `code-check.log`                         |
| Every behaviour group went red under a deliberate bug (32 bugs in round 1, plus 5 in round 2; the round-1 bugs were re-run against the round-2 code) and was restored | `red-tests.md`                                                 |
| Stop and abort suites are stable                                                                                                                                      | `repeat-runs.log` (5 runs per round, vitest exit 0 every time) |
| Other packages are unchanged (components 14, adapters 48, widgets 17, features 40, web 25)                                                                            | `code-check.log`                                               |

Behaviour covered (each has a red run in `red-tests.md`):

- Reducer: every event, deltas and end events after a Reply has ended, unknown Conversation and
  Message IDs, Archived Conversations taking no new Messages, unknown event types and Part kinds.
- `sendMessage`:
  - Normal path: the full event stream, folded through the reducer; the Assistant gets the
    Conversation plus the new User Message and the signal; Parts are numbered; an empty Reply.
  - Chunk handling: loose text, unclosed Parts, unknown chunks, and nothing read after `finished`
    (the stream is closed).
  - Stop: already aborted (the Assistant is never called), aborted mid-Reply (text kept), an
    Assistant that ignores the signal, a throw after the abort counts as Stopped, chunks after the
    abort are dropped.
  - Failure: a throw mid-Reply gives the User-facing message with no raw error, `reply()` throwing
    at once, an `AbortError` without a Stop counts as failed, a cut-off stream.
  - Refusals: blank text, an Archived Conversation, a Reply already in progress; text is sent as
    typed; a broken clock throws before any event.
- Archive and unarchive events; schemas.

## Review round 1 fixes (REVIEW-1.md)

1. **Stop with an Assistant that ignores it.** The stream wrapper reads nothing once the signal
   has aborted: it checks before each read and an `ended` flag. It also drops a chunk that settles
   in the same moment as the Stop. New tests:
   - Reads that resolve at once: exactly `partFinished` then `replyStopped`.
   - A `finished` waiting after the Stop: the Reply is still recorded as Stopped.
   - A chunk resolved in the same moment as the Stop is dropped.

   The "throw after abort" test was rewritten so the Assistant's read is pending when Stop
   arrives. The domain no longer reads after a Stop, so the old version stopped reaching that path.

2. **Unknown Part kind.** `isPartKind` (in `conversation.ts`, backed by a `Record<PartKind, true>`)
   lets `sendMessage` skip an unknown kind without a number, and drop its deltas until a known
   Part starts. New test: the reviewer's probe, where the later text is now kept at index 0.
3. **Abort listener.** It is removed when the stream ends, fails or is closed. New tests in
   `sendMessageCleanup.test.ts` use a recording signal (a fake port, no spies).

The step-6 note about two sends in one tick is added to the plan's Open questions.

## Deviations

These are recorded in `.scratch/chat/PLAN.md` under "Open questions" → "Step 1 deviations":

- `sendMessage` input is `{ conversation, text }`, so it can check `lifecycle` and `status`.
- Archive and unarchive are sync functions that return their event, not async generators.
- `ChatState` is a `ReadonlyMap`.
- Extra stream rules: a cut-off stream fails, loose text starts a Part, unknown chunks are skipped,
  and `next()` is raced against the abort.
- A clock or ID failure throws before any event. Step 6 must handle that throw.
- `sequentialIds` now defaults its prefix to `"id"`.

## Unverified

- The shapes for Tool Calls and Feature Calls (the "Next" section). The design was reviewed by
  reading only. Adding a Part kind should make `emptyPart` in `chatReducer.ts` and the
  `partEvents` switch in `sendMessage.ts` fail to compile until it is handled, but no new kind was
  added to prove it.
- No visible app change, so there is no recording and no `MANUAL_TEST_STEPS.md`.
