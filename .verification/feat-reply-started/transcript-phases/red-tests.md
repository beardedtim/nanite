# Red tests: transcript-phases

Each bug was applied to `packages/widgets/transcript/Transcript.tsx` by `red.sh`
(`./.verification/feat-reply-started/transcript-phases/red.sh <name> <old> <new>`, run from the
worktree root), which then ran `vitest run transcript` in `packages/widgets`, restored the file from
a backup and checked it with `cmp`. Every log ends with `restore: byte-identical`.

| # | Behaviour | Deliberate bug | Test that went red | Failure excerpt | Log |
| - | --------- | -------------- | ------------------ | --------------- | --- |
| 1 | A Waiting Reply shows no cursor | `streaming = outcome?.state === "replying"` (phase ignored) | "shows no cursor for a Waiting Reply, which is still an empty busy Assistant Message" | `expect(element).not.toBeInTheDocument()` / `expected document not to contain element, found <span` | `red-1-waiting-has-cursor.log` |
| 2 | A Waiting Reply's status reads "Dialing the Assistant…" | `waiting: "Assistant is replying…"` | "says it is dialing the Assistant while a Reply waits, then that it is replying" | `Expected … Dialing the Assistant… Received: Assistant is replying…` | `red-2-waiting-says-replying.log` |
| 3 | A Streaming Reply's status reads "Assistant is replying…" | `streaming: "Dialing the Assistant…"` | "says the Assistant is replying, outside the log, while it is"; "says it is dialing…" | `Expected … Assistant is replying… Received: Dialing the Assistant…` | `red-3-streaming-says-dialing.log` |
| 4 | A Streaming Reply shows the cursor (with and without text) | `streaming = outcome?.state === "replying" && false` | "shows a cursor for a Streaming Reply that has said nothing yet"; "shows a cursor after the last text…"; "says it is dialing…" | `Cannot find element with locator: …getByRole('article', { name: 'Assistant' }).getByText('▍')` | `red-4-streaming-no-cursor.log` |
| 5 | A Waiting Reply is still an `aria-busy` article named "Assistant" | `aria-busy={streaming ? …}` | "shows no cursor for a Waiting Reply, which is still an empty busy Assistant Message" | `expect(element).toHaveAttribute("aria-busy", "true")` | `red-5-waiting-not-busy.log` |
| 6 | The Reply in progress is the **last** Message | `messages.at(0)` instead of `messages.at(-1)` | "says the Assistant is replying, outside the log, while it is"; "says it is dialing…" | `Expected … Assistant is replying… Received:` (empty) | `red-6-first-message-not-last.log` |

A first attempt at bug 4 (`cursorAt = false ? …`) did not go red, correctly: the fallback cursor
for a Reply with no text still drew the cursor, so the cursor was not actually removed. The bug was
replaced with one that removes the Streaming cursor; that log was overwritten.

Chat (`packages/features/chat/Chat.tsx`) only stopped passing `replying`; it has no new behaviour.
Its existing test "shows that the Assistant is replying, and offers Stop instead of Send" still
checks the status line through Chat, now derived from `messages`.
