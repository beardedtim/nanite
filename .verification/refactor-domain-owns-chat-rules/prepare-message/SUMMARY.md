# Summary: prepare-message (plan steps 4 and 5)

## Files changed

- `packages/use-cases/chat/prepareMessage.ts` (new): `prepareMessage`, private `sendRefusal`
  (not exported), `SendRefusal`, `PrepareMessageInput`, `PrepareMessagePorts`, `PreparedMessage`,
  `PrepareMessageResult`, as in the plan's target design.
- `packages/use-cases/chat/prepareMessage.test.ts` (new): 10 tests (8 `it`s, one an `it.each` ×3).
- `packages/use-cases/chat/sendMessage.ts`: takes `PreparedMessage`; returns `ReplyOutcome` (no
  `undefined`); `SendMessagePorts` is `{ assistant, signal }`; removed `SendMessageInput`, the
  refusal branch, the port draws, `sendableTextSchema` and the `z`, `Clock`, `IdGenerator`,
  `Conversation`, `UserMessage` imports. Everything after `messageSent` is as send-never-throws left
  it, except `replyStarted` takes `input.reply.createdAt`. Doc: removed "Sends nothing and returns
  `undefined`…" and "Throws, before yielding anything…"; added that a `throw()` at `messageSent`
  still propagates.
- `packages/use-cases/chat/testChat.ts`: `send()` prepares first, throws if Refused, then sends.
- `packages/use-cases/chat/sendMessage.test.ts`: deleted `describe("what it will not send")` and
  "throws before reporting anything when the time cannot be read" (moved to `prepareMessage.test.ts`);
  removed the unused `brokenClock`, `sequentialIds`, `sendMessage` imports.
- `packages/use-cases/chat/sendMessageCleanup.test.ts`: `generator.return({ state: "stopped" })`.
- `packages/use-cases/index.ts`: exports `prepareMessage` and its types; `SendMessageInput` gone.
- `apps/web/src/state/drain.ts` (new): the shared pipe.
- `apps/web/src/state/useConversationsState.ts`: `send` uses `prepareMessage` and
  `drain(events, fold).finally(...)`; deleted `watchedPorts`, `Started`, `Events`, local `drain`,
  `run`, the `catch`, the copied checks; header bullets and `send` JSDoc per the plan. `archive` is
  untouched.
- `.docs/GLOSSARY.md`: **Refused** after **Message**.
- `.docs/ARCHITECTURE.md`: "Synchronous acceptance" paragraph after the `askAssistant` block;
  "Event flow" item 3 gains the `prepare…` clause.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| Test counts before: use-cases 125, app-web 33 (on the merged base, measured with the change stashed) | `before-change-counts.log` |
| After: use-cases 128 (−7 moved/deleted, +10 new), app-web 33 | `code-check.log` |
| Every new test goes red under its plan break, and the source is restored byte-identical | `red-tests.md`, `red-runs.log` |
| The app test "keeps the User's text…" now guards the `"unavailable"` refusal path; the pipe is covered by "sends a Message with Enter…" | `red-tests.md` rows 9–10 |
| `sendMessage*` + `prepareMessage` suites, `talking-to-the-assistant.test.tsx` and the whole app suite pass 5 runs in a row | `repeat-runs.log` (15× `exit=0`) |
| App tests unchanged | `git diff --stat HEAD -- apps/web/test` prints nothing (MANUAL step 7) |
| The grep `type ===|replyFailed|catch|watchedPorts|text\.trim` on `useConversationsState.ts` prints nothing | MANUAL step 8 (exit 1) |
| `sendRefusal` appears only in `prepareMessage.ts` and is not exported | MANUAL step 9 |
| Send, Stop, blank text kept and double-send behave as before in the dev app on :5203 | `01-…04-*.png`, `flow.webm`, `record-output.log` |
| The store's synchronous guard refuses a second send in the same tick (`[true, false]`, one User Message, one `assistant.reply` call); without it the probe gets `[true, true]` while the app suite stays green | `guard-probe.log`, `guard-probe.test.tsx`, `run-guard-probe.sh` (evidence-only, not run by `code-check`) |
| `pnpm code-check` exits 0 with no diagnostics | `code-check.log` |

## Deviations

- Steps 4 and 5 are built together (the plan's set-up deviation), so the interim `run` without a
  `first` step never existed.
- `sendMessage`'s doc gains two sentences beyond the plan sketch: "`prepareMessage` decides whether a
  Message may be sent; this does not check it again." and, per the send-never-throws review, "A throw
  the caller delivers at `messageSent`, before any Reply exists, still propagates."
- `testChat.send()`'s doc comment is reworded to say it prepares first and fails loudly if Refused.
- `prepareMessage.test.ts` uses small local helpers (`ports()`, `conversationWith`, `countingIds`).
  `countingIds` is a plain object recording draws, as TESTING.md requires (no spies).
- In `useConversationsState.ts` the `archiveConversation` import moved into alphabetical order while
  rewriting the import list.
- The "prepares … with fresh IDs" break draws the Reply's ID before the Message's (an equivalent way
  to "swap the two `ids.next()` calls").

## Unverified

- The `controllers` guard in `useConversationsState.send` (two sends in one tick): no automated
  test; no seam in TESTING.md reaches it; probe only (`guard-probe.log`). Manual step 4 checks the
  Composer and the domain's `"replying"` refusal, not this guard.
- Blank text in the UI never reaches `prepareMessage` (Send is `aria-disabled`); the `"blank"`
  refusal is covered only by `prepareMessage.test.ts`.
- The `"unavailable"` refusal is not exercised in the dev app (it cannot make a port fail); only by
  `prepareMessage.test.ts` and the app test with broken `ids`.
- The app's `archive` still has no app-level test (carried from archive-stops-reply).
