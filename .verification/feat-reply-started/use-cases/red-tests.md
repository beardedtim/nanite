# Red tests: node `use-cases`

Every bug was applied and restored by `red.py` (in this folder). Each run backs the file up, applies
one replacement, runs all use-case tests (`pnpm exec vitest run` in `packages/use-cases`), writes
`<name>.log`, restores from the backup and `cmp`s. On top of that, `sha256sum` of every
`packages/use-cases/chat/*.ts` was taken before each batch and checked after it
(`red-run.log`: "chat files identical").

Before any implementation, the new and changed tests were run once against the unchanged code:
27 failed, 138 passed (`red-first-run.log`). That covers the schema tests
(`accepts a Reply in progress that is waiting|streaming`, `rejects … without a phase`,
`… in a phase it does not know`) and the updated expected event lists.

| # | Behaviour | Deliberate bug (file: change) | Tests that went red | Excerpt | Restore |
| - | --------- | ----------------------------- | ------------------- | ------- | ------- |
| 1 | `sendMessage` yields `replyStarted` on the first chunk | `sendMessage.ts`: `starting()` returns `[]` instead of the `replyStarted` event | 15, incl. `sendMessage start > starts the Reply when the Assistant sends started…`, every `sendMessage >` exact list | `expected [ …(6) ] to strictly equal [ …(7) ]`; `TestTimeoutError` (no `replyStarted` came) | identical |
| 2 | Every later `started` is ignored | `sendMessage.ts`: `partEvents.from` turns every `started` chunk into a `replyStarted` event | `ignores a second started`; `starts the Reply on its first Part chunk … and ignores a later one`; `starts the Reply when the Assistant sends started …` | `+ "type": "replyStarted"` (an extra one) | identical |
| 3 | No `replyStarted` before a chunk arrives (Stop, throw, empty stream while Waiting) | `sendMessage.ts`: `yield* start()` right after asking the Assistant, before the loop | `Stops a Waiting Reply without starting it`; `fails a Waiting Reply … when the Assistant throws`; `… when the stream ends empty`; `fails, not throws, … as the Reply starts streaming` | `expected [ …(3) ] to strictly equal [ …(2) ]` | identical |
| 4 | A chunk that yields no events still starts the Reply | `sendMessage.ts`: call `start()` only for `started`, `finished`, `textDelta` or a `partStarted` of a known kind | `starts the Reply on a chunk it does not know …`; `… on a Part of a kind it does not know …` | `TestTimeoutError: Test timed out in 5000ms.` (no `replyStarted` ever came) | identical |
| 5 | Never throws once `replyRequested` is yielded, including at `replyStarted` | `sendMessage.ts`: wrap `yield* start()` in `try { } catch { }` | `fails, not throws, when something goes wrong as the Reply starts streaming` | `- "type": "replyFailed", + "type": "replyFinished"` | identical |
| 6 | `replyRequested` creates a Waiting Reply | `chatReducer.ts`: `phase: "streaming"` in `replyRequested` | `replyRequested > adds an empty, Waiting Reply …` | `- "phase": "waiting", + "phase": "streaming"` | identical |
| 7 | `replyStarted` moves a Waiting Reply to Streaming | `chatReducer.ts`: `case "replyStarted": return state;` | `replyStarted moves a Waiting Reply to Streaming …`; `sendMessage start > reports the start as soon as it arrives …` (folds the events) | `expected { id: 'm-2', … } to match object { outcome }` | identical |
| 8 | Any Part event moves a Waiting Reply to Streaming, even when its content is dropped | `chatReducer.ts`: `streaming()` changes the phase only when `changed !== undefined` | 7, incl. all 4 `$type moves a Waiting Reply to Streaming even when its content is dropped`, `partFinished moves … and applies its content` | `- "phase": "streaming", + "phase": "waiting"` | identical |
| 9 | `textDelta` on a Waiting Reply applies its text and moves it to Streaming | `chatReducer.ts`: `textDelta` not wrapped in `streaming()` | `textDelta moves a Waiting Reply to Streaming and applies its content`; `… even when its content is dropped` | `- "phase": "streaming", + "phase": "waiting"` | identical |
| 10 | A Streaming Reply is left alone (same state object) when nothing changes | `chatReducer.ts`: `streaming()` returns `changed ?? { ...reply }` | `replyStarted leaves a Reply that is already Streaming alone`; `changes nothing when a Part of a Streaming Reply finishes`; 3 `Parts > ignores …` | `expected Map{…} to be Map{…} // Object.is equality` | identical |
| 11 | `replyStarted` ignores ended Replies, unknown Conversations/Messages, the User's Message | `chatReducer.ts`: `replyStarted` sets the outcome on any Message with the ID, without `changingReply` | `ignores replyStarted once the Reply has ended`; `… for a Conversation it does not hold`; `… for a Message it does not hold`; `ignores Reply events naming the User's Message`; `… already Streaming alone` | `expected Map{…} to be Map{…} // Object.is equality` | identical |
| 12 | `partFinished` still leaves state alone for ended/unknown Replies | `chatReducer.ts`: `partFinished` returns a new Map without `changingReply` | `ignores partFinished once the Reply has ended`; `ignores partFinished for a Message it does not hold`; 2 phase tests; `changes nothing when a Part of a Streaming Reply finishes` | `expected Map{…} to be Map{…} // Object.is equality` | identical |
| 13 | The schema requires a known phase on a Reply in progress | `conversation.ts`: `replyPhaseSchema = z.string().optional()` | `rejects a Reply in progress without a phase`; `… in a phase it does not know` | `expected true to be false` | identical |
| 14 | A Waiting Reply can end (finished, Stopped, failed) | `chatReducer.ts`: `changingReply` refuses to settle a Waiting Reply | `replyFinished|replyStopped ends a Waiting Reply`; `replyFailed ends a Waiting Reply with its error` | `expected { id: 'c-1', … } to match object { messages: [ … ] }` | identical |
| 15 | Archiving Stops a Waiting Reply | `chatReducer.ts`: `stoppingReply` only Stops Streaming Replies | `Stops a Waiting Reply when its Conversation is Archived` | `expected { id: 'reply-1', … } to strictly equal { … }` | identical |

## Note on bug 3

On the first pass bug 3 did not turn `Stops a Waiting Reply without starting it` red: that test
aborted right after `replyRequested`, before the Assistant was asked, so `sendMessage` skipped the
Assistant altogether. I tightened the test to abort only once the fake Assistant has been called,
then re-ran bug 3 and the test went red (`red-3-started-before-any-chunk.log` is the second run;
`red-run.log` has both).

The manual driver `drive-reply.mts` had the same weakness (review 1). Its scenario 3 now presses Stop
only once the silent Assistant has been asked, and scenario 1 prints `(the Assistant sends started)`
just before that chunk. With bug 3 applied (`yield* start()` straight after asking the Assistant,
by hand, the same replacement as in `red.py`), the driver printed `MISMATCH` for scenario 3
(`events: messageSent → replyRequested → replyStarted → replyStopped`, `replyStarted yielded 1 time(s)`)
and `1 scenario(s) failed`, and exited 1. In scenario 1, `replyStarted` came before
`(the Assistant sends started)`. `sendMessage.ts` was restored, and `cmp` against the backup found
no difference (`red-3-driver.log`).

## Bugs re-run after a refactor

After the first full pass, Biome flagged `sendMessage` (cognitive complexity 16 and a `continue`).
I moved the start into a `starting()` helper, and `partEvents.from` now takes `started` and returns
nothing. Bugs 1–5 were rewritten against the new code and re-run, and so were 7, 11 and 12, which
name `streaming(unchanged)`. The table and the `red-*.log` files show the re-run, and `red-run.log`
has every pass. Bugs 6, 8–10 and 13–15 touch code the refactor left alone.

## Fixture-only changes

The `phase: "streaming"` additions in `packages/widgets/transcript/transcript.test.tsx` and
`packages/features/chat/chat*.test.tsx` add no behaviour. Their tests guard nothing new, so no bug
was applied to them. Without the field, type-checking fails (seen as `TS2345 … Property 'phase' is
missing` before the edit).
