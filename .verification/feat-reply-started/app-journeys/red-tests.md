# Red tests

All six were run by `red.sh` (from the worktree root:
`bash .verification/feat-reply-started/app-journeys/red.sh`). Each run backs up the file, makes one
change, runs `apps/web` `vitest run talking-to-the-assistant`, restores from the backup and checks
it with `cmp`. Every log ends with `vitest exit=1` and `restored byte-identical`; `git status`
afterwards showed only this node's two test files and this folder.

The bugs sit in `packages/` (where the behaviour lives) only for the length of one test run; no
change there survives.

| # | Behaviour guarded | Deliberate bug | Test that went red | Failure excerpt | Log |
| - | ----------------- | -------------- | ------------------ | --------------- | --- |
| 1 | A Waiting Reply's status says "Dialing the Assistant…" | `packages/widgets/transcript/Transcript.tsx`: `waiting: "Dialing the Assistant…"` → `waiting: "Assistant is replying…"` | "sees the Assistant being dialed…", "Stops a Reply while it waits…" | `Expected … Dialing the Assistant… Received: Assistant is replying…` | `red-1-waiting-says-replying.log` |
| 2 | A Waiting Reply has no cursor and no text | `Transcript.tsx`: `streaming` = `outcome?.state === "replying"` (phase check dropped) | "sees the Assistant being dialed…" | `Expected … Assistant Received: Assistant▍` | `red-2-waiting-has-cursor.log` |
| 3 | Once started, the Reply streams with "Assistant is replying…" | `Transcript.tsx`: `streaming: "Assistant is replying…"` → `streaming: "Dialing the Assistant…"` | "sees the Assistant being dialed…" (after `start()`), and the existing "sends a Message with Enter…" | `Expected … Assistant is replying… Received: Dialing the Assistant…` | `red-3-streaming-says-dialing.log` |
| 4 | Stop while waiting: the Reply really is Waiting when Stopped | `packages/adapters/memory/scriptedAssistant.ts`: the `hang` step sends `started` (`yield* startReply(reply, signal)`) before hanging | "Stops a Reply while it waits…" | `Expected … Dialing the Assistant… Received: Assistant is replying…` | `red-4-hang-starts-first.log` |
| 5 | Stop while waiting ends the Reply as Stopped | `packages/use-cases/chat/sendMessage.ts` `outcomeOf`: an aborted Reply returns `{ state: "failed", error: replyFailedMessage }` | "Stops a Reply while it waits…" (and the existing "Stops a Reply part way…") | `Cannot find element with locator: … getByRole('article', { name: 'Assistant' }).getByText('Stopped')` | `red-5-stop-fails-reply.log` |
| 6 | `started` alone moves the Reply to Streaming, before any text (from review 1) | `packages/use-cases/chat/chatReducer.ts`: `case "replyStarted": return changingReply(state, event, streaming(unchanged));` → `return state;` | "sees the Assistant being dialed…" (after `start()`, before `say()`) | `Expected … Assistant is replying… Received: Dialing the Assistant…` | `red-6-started-stays-waiting.log` |

The existing status assertion in "sends a Message with Enter…" was not tightened (only a comment
was added), so it needs no red run; red run 3 shows it still guards the Streaming text.
