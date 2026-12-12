# Summary: node `use-cases`

Judged against the rename commit `c06e489` ("Rename the replyStarted event to replyRequested").
`rename-code-check.log` is Phase A's code-check (exit 0).

(Written by the implementer, saved to disk by the orchestrator: the implementer's harness refused
the write.)

## Files changed (Phase B)

| File | Change |
| --- | --- |
| `packages/use-cases/chat/ports.ts` | `ReplyChunk` gains `{ type: "started" }`: optional, sent once before any other chunk |
| `packages/use-cases/chat/events.ts` | New `replyStarted { conversationId, messageId }`; the docblock says what `replyRequested` and `replyStarted` mean |
| `packages/use-cases/chat/conversation.ts` | `replyPhaseSchema` / `ReplyPhase`; the `replying` outcome requires `phase: "waiting" \| "streaming"`; assistant-Message docblock |
| `packages/use-cases/chat/sendMessage.ts` | `starting()` yields `replyStarted` once, on the first chunk of any kind; `partEvents.from` ignores `started`; the docblock gives the new order and the cases with no `replyStarted` |
| `packages/use-cases/chat/chatReducer.ts` | `replyRequested` creates a Waiting Reply; `streaming()` moves a Waiting Reply to Streaming on `replyStarted`, `partStarted`, `textDelta` and `partFinished`, even when content is dropped; `partFinished` goes through `changingReply` |
| `packages/use-cases/index.ts` | Exports `ReplyPhase` and `replyPhaseSchema` |
| `packages/use-cases/chat/testChat.ts` | `opening` split into `requested` and `started`; `aReply()` is Streaming |
| `packages/use-cases/chat/sendMessage{,Stop,Failure}.test.ts` | Expected event lists use `requested` and `started` |
| `packages/use-cases/chat/sendMessageStart.test.ts` (new, 11 tests) | Explicit start; start reported at once; throw at the start; duplicate `started`; implied start (Part chunk, `finished`, unknown chunk, unknown Part kind); Stop, throw or empty stream while Waiting |
| `packages/use-cases/chat/chatReducerPhases.test.ts` (new, 13 tests) | Waiting to Streaming on each event; dropped content; already Streaming; a Waiting Reply ending and being archived |
| `packages/use-cases/chat/chatReducer.test.ts`, `chatReducerEndings.test.ts` | `replyRequested` makes a Waiting Reply; `replyStarted` and `partFinished` added to the ended, unknown-ID and User's-Message lists |
| `packages/use-cases/chat/conversation.test.ts` | +4: both phases accepted; a missing or unknown phase rejected |
| widget and feature chat test fixtures | `phase: "streaming"` only |
| `.docs/GLOSSARY.md` | **Reply** "from the moment it is requested"; new **Waiting** and **Streaming** |

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| Real `sendMessage` + `chatReducer` give `messageSent → replyRequested → replyStarted → …`, and the Reply moves from waiting to streaming; `replyStarted` comes only after the Assistant sends `started` | `manual-run.log`, scenarios 1–2 |
| A late `started` is ignored | `manual-run.log`, scenario 2; `red-2-every-started-starts.log` |
| Stop while Waiting, after the Assistant has been asked, yields no `replyStarted` | `manual-run.log`, scenario 3; `red-3-started-before-any-chunk.log`; `red-3-driver.log` (the driver fails under bug 3) |
| Every new or tightened test went red once, and every source file was restored identical | `red-tests.md`, `red-run.log`, `red-*.log`, `red-first-run.log` |
| The stream and abort suites are stable | `repeat-runs.log` (5 of 5 runs) |
| `pnpm code-check` exits 0 with no diagnostics | `code-check.log` |

## Test counts

| Package | Before | After |
| --- | --- | --- |
| use-cases | 133 | 166 |
| components | 34 | 34 |
| adapters | 67 | 67 |
| widgets | 39 | 39 |
| features | 60 | 60 |
| apps/web | 33 | 33 |

## Deviations

1. **`conversation.ts` docblock:** it did not name `replyStarted` on this branch, so the rename left it alone. Phase B rewrote it to name the phases.
2. **New exports:** `ReplyPhase` and `replyPhaseSchema` are exported, following the existing pattern for schemas and types.
3. **Where `started` is handled:** `partEvents.from` takes `started` and returns nothing, and `starting()` reports the start. Handling it in the loop broke Biome's complexity limit and needed a `continue`. Behaviour is unchanged.
4. **Extra tests:** a throw at `replyStarted`; endings and archive of a Waiting Reply; `replyStarted` and `partFinished` in the ended and unknown-ID lists.
5. **Tightened test:** "Stops a Waiting Reply without starting it" now aborts after the Assistant has been asked, because the first version did not go red under bug 3.

## Unverified

- Nothing is visible in the app yet, so there are no screenshots; the Transcript is unchanged by design (node `transcript-phases`).
- `pnpm test:slow` was not run, because no service or client adapter changed.
