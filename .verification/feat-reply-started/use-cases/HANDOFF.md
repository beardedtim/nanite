# Hand-off notes from node `use-cases`

## For `transcript-phases`

- The in-progress outcome is `{ state: "replying", phase: "waiting" | "streaming" }`. `phase` is
  required. `ReplyPhase` (type) and `replyPhaseSchema` are exported from `@nanite/use-cases`.
  Import the type with `import type`.
- `replyRequested` makes both the Conversation's `status` `"replying"` and a last Message that is
  the Assistant's, with `parts: []` and `phase: "waiting"`. So "the last Message is the
  Assistant's and its outcome is `replying`" holds whenever `status === "replying"`, as Design 7
  assumes. A Waiting Reply always has no Parts: the reducer moves it to Streaming on any Part event.
- I added `phase: "streaming"` to every `{ state: "replying" }` in
  `packages/widgets/transcript/transcript.test.tsx` (4 places, one of them multi-line, in
  "shows a cursor after the last text of a Reply in progress only"), `packages/features/chat/chat.test.tsx`
  (3) and `packages/features/chat/chat-scrolling.test.tsx` (1). You edit the same lines, so expect
  to rebase or merge onto them. I changed no test's behaviour or name there, and `replying: true|false`
  is still passed to `TranscriptContext` in the widget tests.

## For `scripted-start`

- `ReplyChunk` now starts with `| { readonly type: "started" }`. Its docblock says to send it once,
  before any other chunk, and that it is optional.
- `sendMessage` yields `replyStarted` on the first chunk of any type, and ignores every later
  `started`. So today's scripted Assistant, which sends no `started`, works unchanged, and no exact
  chunk list in the adapter tests changed in this node.

## For `app-journeys`

- `gatedAssistant` sends no `started`. With it, the Reply is Waiting only until its first chunk
  (`partStarted`), then Streaming, so the existing journey sees a Streaming Reply by the time
  "It is" shows.
- Stop while Waiting is proved at the use-case level: `messageSent → replyRequested → replyStopped`,
  with no `replyStarted`, and the Reply ends `stopped` with no Parts. See
  `sendMessage start > Stops a Waiting Reply without starting it` and scenario 3 of `drive-reply.mts`.
