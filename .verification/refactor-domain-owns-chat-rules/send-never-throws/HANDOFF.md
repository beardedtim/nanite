# Hand-off: send-never-throws

## For `prepare-message`

When `sendMessage` takes a `PreparedMessage`, keep everything after `messageSent` exactly as it is now:

- `const parts = partEvents(reply)` and `let ending: Ending = "cutOff"` sit **before** the `try`;
  the `try` starts with `yield { type: "replyStarted", ...reply, createdAt }` (use
  `input.reply.createdAt`). Moving that yield above the `try` breaks "fails, not throws, when
  something goes wrong as the Reply starts".
- The `if (!ports.signal.aborted)` check is **inside** the `try`, after `replyStarted`.
- `outcomeOf(ending, aborted)` and the `type Ending` alias are private, above the first export
  (`replyFailedMessage`). Keep the abort check before the `"threw"` check.
- Closing events are yielded one at a time, each in its own `try { yield event } catch {}`.
- The return type is still `ReplyOutcome | undefined` here; narrowing it to `ReplyOutcome` is yours
  (and `sendMessageCleanup.test.ts`'s `generator.return(undefined)` then stops type-checking, as the
  plan notes).
- Doc comment: remove "Sends nothing and returns `undefined`…" and "Throws, before yielding
  anything, if the clock or ID ports fail." Keep the "Never throws…" and "Stop a Reply only through
  `signal`…" paragraphs (already added). The `signal` port doc already reads "Aborting it Stops the
  Reply. The only way to Stop one." as in the plan's sketch.
- The five new tests use `send()` from `testChat.ts` (which passes `{ conversation, text }` with
  fixed clock and IDs). When you change `send()` to prepare first, these tests should need no edit.
