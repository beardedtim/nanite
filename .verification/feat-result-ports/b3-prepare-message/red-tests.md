# Red tests: b3-prepare-message

Each bug was made in a copy-backed file, the test run, then the file restored from the backup and
checked with `cmp` (each printed `RESTORED_IDENTICAL`). Before the code change, the updated
`prepareMessage.test.ts` was also run against the old code: 9 failed, 1 passed (the "draws no ID"
test, which this node didn't change).

## 1. Success returns `ok(prepared)`

- **Bug:** `packages/use-cases/chat/prepareMessage.ts`, the success return becomes the old shape:
  `return { accepted: true, prepared: { conversation: input.conversation, message, reply } } as never;`
- **Red:** `chat/prepareMessage.test.ts`, 2 failed:
  - "prepares the User's Message and the Reply, with fresh IDs and the time":
    `AssertionError: expected { accepted: true, prepared: { …(3) } } to strictly equal { ok: true, value: { …(3) } }`
  - "keeps the text as typed, surrounding space included":
    `AssertionError: expected undefined to strictly equal [ Array(1) ]`
- **Restore:** `cmp` identical.

## 2. A Refusal returns `err(<refusal>)`

- **Bug:** same file, `return err(refusal);` becomes `return { accepted: false, refusal } as never;`
- **Red:** 5 failed: the three "Refuses blank text" cases, "Refuses a Message to an Archived
  Conversation" and "Refuses a Message while a Reply is in progress", for example
  `AssertionError: expected { accepted: false, refusal: 'blank' } to strictly equal { ok: false, error: 'blank' }`.
- **Restore:** `cmp` identical.

## 3. The bug net: a throwing clock or ID port gives `err("unavailable")`

- **Bug:** same file, the `catch` body `return err("unavailable");` becomes
  `throw new Error("bug net removed");`
- **Red:** 2 failed: "Refuses, without throwing, when the time cannot be read" and "… when no ID can
  be made", each with `Error: bug net removed`.
- **Restore:** `cmp` identical.

## 4. `testChat.ts` `send()` hands `sendMessage` the `ok` value

- **Bug:** `packages/use-cases/chat/testChat.ts`, `sendMessage(result.value, …)` becomes
  `sendMessage((result as never as { prepared: never }).prepared, …)`.
- **Red:** `vitest run chat`: 5 files failed, 41 tests failed, 40 with
  `TypeError: Cannot destructure property 'conversation' of 'input' as it is undefined.`
- **Restore:** `cmp` identical.

## 5. The app sends on `ok`

- **Bug:** `apps/web/src/state/useConversationsState.ts`, `if (!result.ok) {` becomes
  `if (result.ok) {`.
- **Red:** `apps/web/test/talking-to-the-assistant.test.tsx`: all 8 failed (no Message is ever
  sent).
- **Restore:** `cmp` identical.

## 6. The app does not send on `err`

- **Bug:** same file, `if (!result.ok) {` becomes `if (result.ok === undefined) {`, so an `err`
  falls through to `sendMessage`.
- **Red:** 1 failed, "keeps the User's text in the Composer when the Message cannot be sent" (it
  gives the app an ID port that throws, so `prepareMessage` returns `err("unavailable")`):
  `expect(element).toHaveValue("Keep me")` … `Matcher did not succeed in time`, with
  `TypeError: Cannot destructure property 'conversation' of 'input' as it is undefined.`
- **Restore:** `cmp` identical.
