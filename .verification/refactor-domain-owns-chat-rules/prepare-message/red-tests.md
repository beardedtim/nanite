# Red checks: prepare-message

Method, for each row: copy the file to a backup, apply the break, run only the affected test file
with `-t <name>`, see it fail, copy the backup back, `cmp` it against the backup. Full output (with
each break's `diff`): `red-runs.log`. Every row ended with "restore: cmp identical".

| Behaviour / test | Break (file: change) | Test run | Failure excerpt |
| --- | --- | --- | --- |
| "prepares the User's Message and the Reply, with fresh IDs and the time" | `prepareMessage.ts`: draw the Reply's ID before the Message's (swap the two `ids.next()` draws) | `use-cases chat/prepareMessage.test.ts` | `AssertionError: expected { accepted: true, prepared: { …(3) } } to strictly equal …` |
| "keeps the text as typed, surrounding space included" | `prepareMessage.ts`: Part text `input.text.trim()` | same | `expected [ { kind: 'text', text: '- item' } ] to strictly equal [ Array(1) ]` |
| "Refuses blank text %j" (×3) | `prepareMessage.ts`: `sendableTextSchema = z.string()` | same | 3 failed; `expected { accepted: true, … } to strictly equal { accepted: false, refusal: 'blank' }` |
| "Refuses a Message to an Archived Conversation" | `prepareMessage.ts`: delete the `archived` check | same | `expected { accepted: true, prepared: … } to strictly equal { Object (accepted, refusal) }` |
| "Refuses a Message while a Reply is in progress" | `prepareMessage.ts`: delete the `replying` check | same | same shape of failure |
| "Refuses, without throwing, when the time cannot be read" | `prepareMessage.ts`: `catch` replaced by `finally` (draws no longer caught) | same | `Error: clock unavailable` |
| "Refuses, without throwing, when no ID can be made" | same break | same | `Error: ids unavailable` |
| "draws no ID for a Message it Refuses" | `prepareMessage.ts`: refusal check moved below the draws | same | `expected 2 to be +0` |
| App: "keeps the User's text in the Composer when the Message cannot be sent" (now via the `"unavailable"` refusal) | `useConversationsState.ts`: `if (!result.accepted) { return true; }` | `app-web test/talking-to-the-assistant.test.tsx` | `expect(element).toHaveValue(Keep me)` … `Matcher did not succeed in time` |
| App pipe (step 5): "sends a Message with Enter, and sees the Reply stream in and finish" | `drain.ts`: delete `fold(step.value);` | same | `Cannot find element with locator: …getByRole('article', { name: 'User' })` |

Not given a break: the edits to `sendMessage.test.ts` (deletions only), `sendMessageCleanup.test.ts`
(`return({ state: "stopped" })`, a type change; assertions unchanged), and `testChat.send()` (all 30
`sendMessage*` tests pass through it unchanged).
