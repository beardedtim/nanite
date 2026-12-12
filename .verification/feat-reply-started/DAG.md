# DAG: feat/reply-started

Plan: `.scratch/streaming-events/PLAN.md` (revision 3).

## Nodes

| id | Plan section | Builds | Files and packages | Observable result | Depends on |
| --- | --- | --- | --- | --- | --- |
| `use-cases` | Naming; Design 1–5, 10; Tests: use-cases; Order 1, 2, 6 | Rename `replyStarted` → `replyRequested` (its own commit, first). Then the `started` chunk, the new `replyStarted` event, `phase` on the `replying` outcome, `sendMessage` order and implied start, reducer phases. `phase: "streaming"` in widget and feature fixtures. Comments in `useConversationsState.ts`. GLOSSARY: Reply, Waiting, Streaming. | `packages/use-cases/chat/*`, `packages/use-cases/index.ts`, `packages/widgets/transcript/transcript.test.tsx`, `packages/features/chat/chat*.test.tsx`, `apps/web/src/state/useConversationsState.ts`, `.docs/GLOSSARY.md` | A script driving `sendMessage` + `chatReducer` prints `messageSent → replyRequested → replyStarted → …` and the Reply's phase moving `waiting` → `streaming`; Stop while waiting prints no `replyStarted`. Use-case tests. | — |
| `scripted-start` | Design 6; Tests: adapters; Order 3 | `{ start: true }` step, exhaustive `playStep`, script rules in `parseSteps`, implied `started` before the first non-empty `say` or before `finished`, `echoScriptWith(waitMs, startWaitMs)`, `echoStartWaitMs`. | `packages/adapters/memory/*`, `packages/adapters/index.ts` (add export) | A script printing the chunks of real scripts: explicit start, implied start, say-nothing, invalid scripts failing; echo shows the start pause. Adapter tests. | `use-cases` |
| `transcript-phases` | Design 7–9; Tests: widgets, features; Order 4 | Transcript derives the Reply in progress and its phase from `messages`; waiting shows no cursor and "Dialing the Assistant…"; `replying` leaves `TranscriptContract`; Chat stops passing it. | `packages/widgets/transcript/*`, `packages/features/chat/Chat.tsx`, `packages/features/chat/*.test.tsx` | Widget tests by role and text; the running app still shows "Assistant is replying…" while a Reply streams. | `use-cases` |
| `app-journeys` | Tests: apps; Order 5 | Start-gated fake in `assistantFakes.ts`; journey "sees Dialing, then the Reply streams in"; Stop while waiting via `[{ hang: true }]`; status assertion in `talking-to-the-assistant.test.tsx`. | `apps/web/test/*` | App tests; the running app shows "Dialing the Assistant…" for about 300 ms, then the echo streams with "Assistant is replying…". | `transcript-phases`, `scripted-start` |

## Edges

- `scripted-start` → `use-cases`: implements the `started` chunk of `ReplyChunk`, which `use-cases` creates.
- `transcript-phases` → `use-cases`: reads the `phase` field `use-cases` adds to the outcome, and edits the same `transcript.test.tsx` / `chat*.test.tsx` fixture lines `use-cases` changes.
- `app-journeys` → `transcript-phases`: asserts the "Dialing the Assistant…" status the Transcript renders.
- `app-journeys` → `scripted-start`: its observable result in the running app needs `echoScript`'s pause before the start.

`scripted-start` and `transcript-phases` share no file, so they run in parallel.

## Waves

1. `use-cases`
2. `scripted-start`, `transcript-phases`
3. `app-journeys`
