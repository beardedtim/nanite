# Manual test steps: Transcript shows a Waiting and a Streaming Reply differently

## Setup

From the worktree root (`/home/mothew/Projects/nanite/.worktrees/transcript-phases`):

```sh
pnpm install
PORT=5201
setsid pnpm --filter @nanite/app-web exec vite --port $PORT --strictPort > /tmp/dev.log 2>&1 < /dev/null & PID=$!
timeout 60 bash -c "until curl -s -o /dev/null http://localhost:$PORT/; do sleep 1; done"
```

Stop it afterwards with `kill -- -$PID`.

## Steps

1. Run `cd packages/widgets && timeout 300 pnpm exec vitest run transcript`.
   **Expect:** `Tests 12 passed (12)`, including "shows no cursor for a Waiting Reply, which is
   still an empty busy Assistant Message", "says it is dialing the Assistant while a Reply waits,
   then that it is replying" and "shows a cursor for a Streaming Reply that has said nothing yet".

2. Run `cd packages/features && timeout 300 pnpm exec vitest run`.
   **Expect:** `Tests 60 passed (60)`; Chat still shows "Assistant is replying…" for a Streaming
   Reply, now that it no longer passes `replying` to the Transcript.

3. Open `http://localhost:5201/assistant`, type 60 words into the "Message" box (for example
   `word1 word2 … word60`) and press Enter. Watch the line under the Conversation while the Reply
   streams.
   **Expect:** under the Assistant's text, a pulsing `▍` cursor and the grey line
   "Assistant is replying…"; the button reads "Stop". "Dialing the Assistant…" may flash for an
   instant before that, or not be visible at all: the scripted Assistant does not pause before
   starting yet (node `scripted-start` adds that). (screenshot: `02-streaming.png`, video:
   `flow.webm`)

4. Wait for the Reply to finish.
   **Expect:** the Reply shows all 60 words with no cursor, the status line is empty and the button
   reads "Send". (screenshot: `03-finished.png`)

5. Optional, scripted version of steps 3–4: with the dev server up, run
   `cd apps/web && PORT=5201 node --input-type=module < /home/mothew/Projects/nanite/.worktrees/transcript-phases/.verification/feat-reply-started/transcript-phases/record.mjs`.
   **Expect:** it prints
   `status texts seen: ["","Dialing the Assistant…","Assistant is replying…",""]` and rewrites the
   screenshots and `flow.webm` in this folder.

## Not covered

- Seeing "Dialing the Assistant…" on screen for long enough to read in the running app: that needs
  the echo's pause before `started` (node `scripted-start`) and the start-gated journey test (node
  `app-journeys`). The widget test covers it.
- What a screen reader actually announces; the tests check the `role="status"` text only.
