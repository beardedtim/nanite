# Manual test steps: `AssistantApi` reports failures as a `failed` chunk (node b6-assistant-result)

`ReplyChunk` gains `{ type: "failed"; error: AssistantError }`, with
`AssistantError = { kind: "unavailable"; detail: string }`. When the Assistant's stream ends with a
`failed` chunk, `sendMessage` fails the Reply with the usual failed-Reply message and no
`replyStarted`. When the signal aborts, the stream just ends: no `failed` chunk, no rejection. The
scripted Assistant follows both rules. A stream that throws or rejects is now a bug, and
`sendMessage`'s `catch` still reports it as a failed Reply.

## Setup

Run from the root of the worktree (or of `feat/result-ports` once merged):

```sh
pnpm install
PORT=5207
setsid pnpm --filter @nanite/app-web exec vite --port $PORT --strictPort > .verification/feat-result-ports/b6-assistant-result/dev.log 2>&1 < /dev/null & PID=$!
timeout 60 bash -c "until curl -s -o /dev/null http://localhost:$PORT/; do sleep 1; done"
```

No sign-in, Keycloak or API is needed: `/assistant` is open to a signed-out User, and the app uses
the in-browser echo Assistant. If this is the first run on the machine:
`pnpm --filter @nanite/app-web exec playwright install chromium`.

When you are done, stop the server with `kill -- -$PID`. After that, `curl http://localhost:5207/`
should fail.

## Steps

1. `(cd packages/adapters && node ../../.verification/feat-result-ports/b6-assistant-result/drive-scripted-assistant.mts); echo exit=$?`
   (This drives the real scripted Assistant; Node 24 strips the TypeScript itself.)
   **Expect:** `exit=0`, and five sections (log: `drive-scripted-assistant.log`):
   - "1. a fail step": `started`, `partStarted`, deltas `"Let "` and `"me"`, then
     `{"type":"failed","error":{"kind":"unavailable","detail":"socket closed"}}`, then
     `ENDED: stream returned without rejecting`. "never said" is not streamed.
   - "2. abort mid-stream": deltas `"one "`, `"two "`, `-- abort`, then `ENDED: …`. There is no
     `partFinished`, `finished` or `failed` after the abort.
   - "3. abort during a hang" and "4. abort during a long wait": `-- abort after 200 ms`, then
     `ENDED: … (after ~200 ms)`. Nothing is streamed after the abort.
   - "5. an invalid script": `REJECTED: Error: The Assistant's script is invalid` (D5: a bug in
     the caller still throws).
2. `(cd apps/web && timeout 300 npx vitest run test/talking-to-the-assistant.test.tsx); echo exit=$?`
   **Expect:** 8 passed, `exit=0`. "says when a Reply fails, and lets the User send again" runs the
   real app with a scripted Assistant whose `fail` step now sends a `failed` chunk. The Reply shows
   "Let me" and an alert reading "The Assistant ran into a problem and could not finish its
   reply.", and "socket closed" does not appear on screen. The echo Assistant in the running app
   never fails, so this test is how the failed-Reply path is shown in the app.
3. Open `http://localhost:5207/assistant`, type `Hello from b6` in the "Message" box and press
   Enter.
   **Expect:** a "User" bubble "Hello from b6", then an "Assistant" Reply echoing "Hello from b6".
   The Reply finishes (no `▍` cursor) and the button reads Send again.
   (screenshot: `01-reply-finished.png`)
4. Paste a long Message (for example, 80 words) and press Enter. Wait about a second, until the
   Reply is streaming (the `▍` cursor and "Assistant is replying…" show), then click **Stop**.
   **Expect:** the Reply keeps the words it had streamed and stops partway (in the recording it
   ends at word18, well short of word80). It shows "Stopped" under the text, with no error alert.
   The button reads Send again. (screenshots: `02-streaming-before-stop.png`, `03-stopped.png`)

Steps 3 and 4 are scripted: with the server up,
`(cd apps/web && PORT=5207 timeout 120 node --input-type=module < ../../.verification/feat-result-ports/b6-assistant-result/record.mjs); echo exit=$?`
prints the checks (`reply: Assistant article = "AssistantHello from b6"`,
`stop: shows Stopped = true`, `stop: has the last word = false`,
`stop: any alert in the Conversation = 0`) and `done`. It writes the three screenshots and
`flow.webm` into the folder `OUT_DIR` names, or into this node's evidence folder in the b6 worktree
if `OUT_DIR` is not set (log: `record.log`).

5. `(cd packages/use-cases && timeout 120 npx vitest run chat/); echo exit=$?`
   **Expect:** 121 passed, `exit=0`. This includes the new tests: a `failed` chunk before and
   after the Reply starts, an Assistant that ends quietly on Stop, a `failed` chunk after the
   abort, and a stream that rejects on the abort (the bug path).
6. `git grep -n throwIfAborted packages/adapters; echo exit=$?`
   **Expect:** no output, `exit=1`.

## Not covered

- In the running app the echo Assistant never fails, so a failed Reply is shown only through the
  app test in step 2 and the script in step 1, not by hand in the browser.
- No real Assistant adapter (HTTP or LLM) exists yet. Only the scripted Assistant implements the
  new port contract.
