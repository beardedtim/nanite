# Manual test steps: app journeys for a Waiting and a Streaming Reply

## Setup

From the worktree root (`/home/mothew/Projects/nanite/.worktrees/app-journeys`):

```sh
pnpm install
PORT=5202
E=.verification/feat-reply-started/app-journeys
setsid pnpm --filter @nanite/app-web exec vite --port $PORT --strictPort > $E/dev.log 2>&1 < /dev/null & PID=$!
timeout 60 bash -c "until curl -s -o /dev/null http://localhost:$PORT/; do sleep 1; done"
```

Stop it afterwards with `kill -- -$PID`; `curl http://localhost:5202/` should then fail.

## Steps

1. Run `cd apps/web && timeout 300 pnpm exec vitest run talking-to-the-assistant`.
   **Expect:** `Tests 8 passed (8)`, including "sees the Assistant being dialed until it starts,
   then the Reply stream in" and "Stops a Reply while it waits for the Assistant, leaving it with
   no text".

2. Run `cd apps/web && timeout 300 pnpm exec vitest run`.
   **Expect:** `Test Files 7 passed (7)` and `Tests 35 passed (35)`.

3. Open `http://localhost:5202/assistant`, type 60 words into the "Message" box (for example
   `word1 word2 … word60`) and press Enter. Watch the grey line under the Conversation.
   **Expect:** for about a third of a second it reads "Dialing the Assistant…", under an empty
   "Assistant" Message with no `▍` cursor, and the button reads "Stop".
   Then the words stream in with a pulsing `▍` cursor and the line reads
   "Assistant is replying…". (screenshots: `02-dialing.png`, `03-streaming.png`; video: `flow.webm`)

4. Wait for the Reply to finish.
   **Expect:** the Reply shows all 60 words with no cursor, the status line is empty and the
   button reads "Send". (screenshot: `04-finished.png`)

5. Optional, scripted version of steps 3–4, with the dev server up: run
   `cd apps/web && PORT=5202 node --input-type=module < /home/mothew/Projects/nanite/.worktrees/app-journeys/.verification/feat-reply-started/app-journeys/record.mjs`.
   **Expect:** it prints `cursors while dialing: 0` and a `status texts seen` list in the order
   `""`, `"Dialing the Assistant…"` (cursor false), `"Assistant is replying…"` (cursor true, about
   300 ms after the dialing entry), `""`. It rewrites the screenshots and `flow.webm` here.

## Not covered

- Stopping a Reply while it waits in the running app: the echo's 300 ms pause is shorter than
  Stop's 400 ms guard, so it cannot be done by hand. Step 1's test covers it with a scripted
  `[{ hang: true }]` Assistant.
- What a screen reader announces; the tests check the `role="status"` text only.
