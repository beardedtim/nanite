# Manual test steps: tell the app when the Assistant starts replying

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-reply-started/evidence.tar.xz -C .verification/feat-reply-started`.

The app now tells a **Reply** that is **Waiting** for the Assistant apart from one that is
**Streaming**. The `replyStarted` event was renamed `replyRequested`, and a new `replyStarted`
event is yielded once the Assistant starts. The Transcript shows "Dialing the Assistant…" while a
Reply waits, and the scripted Assistant that the web app uses waits about 300 ms before it starts.

Plan: `.scratch/streaming-events/PLAN.md` (revision 3). DAG: `DAG.md`. Each node's own steps
and evidence are in its folder (`use-cases/`, `scripted-start/`, `transcript-phases/`,
`app-journeys/`).

## Setup

Run these from the repository root, on branch `feat/reply-started`:

```sh
pnpm install
PORT=5173
setsid pnpm --filter @nanite/app-web exec vite --port $PORT --strictPort > .verification/feat-reply-started/dev.log 2>&1 < /dev/null & PID=$!
timeout 60 bash -c "until curl -s -o /dev/null http://localhost:$PORT/; do sleep 1; done"
```

When you are done, stop the server with `kill -- -$PID`. After that, `curl http://localhost:5173/`
should fail.

## Steps

1. Run `pnpm --dir services/api exec tsx "$PWD/.verification/feat-reply-started/use-cases/drive-reply.mts"; echo "exit=$?"`.
   This drives the real `sendMessage` and `chatReducer`.
   **Expect:** `ALL OK` and `exit=0`, and three scenarios:
   - The Assistant sends `started`. The events are `messageSent → replyRequested → replyStarted →
     partStarted → textDelta → textDelta → partFinished → replyFinished`. The `replyStarted` line
     comes after `(the Assistant sends started)`. The phases are `waiting → streaming`.
   - The Assistant sends no `started`. The first text starts the Reply, and a late `started` is
     ignored: `replyStarted yielded 1 time(s)`.
   - Stop while Waiting, after the Assistant has been asked. The events are
     `messageSent → replyRequested → replyStopped`, with `replyStarted yielded 0 time(s)`.

   (log: `final-drive-reply.log`)
2. Run `pnpm --dir services/api exec tsx "$PWD/.verification/feat-reply-started/scripted-start/drive-script.mts"; echo "exit=$?"`.
   This plays real scripts through the scripted Assistant.
   **Expect:** `ALL OK`, `exit=0`, and eight scripts, each ending `OK`.
   - An explicit `start` sends `started` first.
   - With no `start`, `started` comes just before the first text, or just before `finished` when
     the script says nothing.
   - A leading `hang` that is Stopped never sends `started`.
   - Two `start`s, or a `start` after text, fail with "The Assistant's script is invalid", and no
     chunk is sent.
   - `echoScript` sends `started` at about 300 ms, then the words 40 ms apart.

   (log: `final-drive-script.log`)
3. Run `sed -n '/^\*\*Reply\*\*/,/^\*\*Tool\*\*/p' .docs/GLOSSARY.md`.
   **Expect:**
   - **Reply** runs "from the moment it is requested", and is first **Waiting**, then
     **Streaming**.
   - **Waiting** has its own entry, with _Avoid_: Pending, queued, connecting.
   - **Streaming** has its own entry, with _Avoid_: Generating.
4. Open `http://localhost:5173/assistant`. Type `word1 word2 … word60` (60 words) into the
   "Message" box and press Enter.
   **Expect:**
   - For about a third of a second, the grey line under the Conversation reads "Dialing the
     Assistant…". The "Assistant" Message above it is empty, with no `▍` cursor, and the button
     reads "Stop".
   - Then the words stream in with the `▍` cursor, and the line reads "Assistant is replying…".

   (screenshots: `02-dialing.png`, `03-streaming.png`)
5. Wait for the Reply to finish.
   **Expect:** all 60 words show, with no cursor. The status line is empty, and the button reads
   "Send". (screenshot: `04-finished.png`)
6. Type another 60 words (for example `again1 … again60`) and press Enter. Once "Assistant is
   replying…" shows, wait about half a second and press "Stop".
   **Expect:** the Reply keeps the words it had said so far and shows "Stopped". The status line is
   empty, and the button reads "Send". (screenshot: `05-stopped-while-streaming.png`)
7. Optional: a script that runs steps 4–6, with the dev server up. Run
   `cd apps/web && PORT=5173 node --input-type=module < /home/mothew/Projects/nanite/.verification/feat-reply-started/record.mjs`.
   **Expect:**
   - It prints `cursors while dialing: 0` and `stopped Reply kept words: N of 60`, where N is
     between 1 and 59.
   - The `status texts seen` list repeats `""`, then "Dialing the Assistant…" with `cursor:false`,
     then "Assistant is replying…" with `cursor:true` about 300 ms later, then `""`, once per Send.
   - It rewrites the screenshots and `flow.webm` in this folder.
8. Run `cd apps/web && timeout 300 pnpm exec vitest run talking-to-the-assistant`.
   **Expect:** `Tests  8 passed (8)`. This includes "sees the Assistant being dialed until it
   starts, then the Reply stream in" and "Stops a Reply while it waits for the Assistant, leaving
   it with no text".
9. Run `timeout 600 pnpm code-check; echo "exit=$?"`.
   **Expect:** `exit=0`, with no warnings. The test counts are use-cases 166, components 34,
   adapters 78, widgets 41, features 60 and apps/web 35.

## Not covered

- **Stopping a Reply while it waits, in the running app.** The echo's 300 ms pause is shorter than
  Stop's 400 ms guard, so a person can't do it by hand. Step 1 (use-case level) and step 8's
  journey (app level) cover it.
- **What a screen reader announces.** The tests check only the `role="status"` text and the
  `aria-busy` article.
- **A real model adapter.** None is built; the plan leaves it out of scope.
