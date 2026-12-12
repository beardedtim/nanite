# Manual test steps: `prepareMessage` returns a `Result` (node b3-prepare-message)

`prepareMessage` now returns `Result<PreparedMessage, SendRefusal>` from `@nanite/lib`:
`ok(prepared)` when the Message can be sent, `err("blank" | "archived" | "replying" |
"unavailable")` when it is Refused. `PrepareMessageResult` is gone. The web app and the chat test
helper `send()` read `result.ok` and `result.value`.

## Setup

Run from the root of the worktree (or of `feat/result-ports` once merged):

```sh
pnpm install
PORT=5204
setsid pnpm --filter @nanite/app-web exec vite --port $PORT --strictPort > .verification/feat-result-ports/b3-prepare-message/dev.log 2>&1 < /dev/null & PID=$!
timeout 60 bash -c "until curl -s -o /dev/null http://localhost:$PORT/; do sleep 1; done"
```

No sign-in, Keycloak or API is needed: `/assistant` is open to a signed-out User, and the app uses
the in-browser echo Assistant. First run on a machine only:
`pnpm --filter @nanite/app-web exec playwright install chromium`.

When you are done, stop the server with `kill -- -$PID`. After that, `curl http://localhost:5204/`
should fail.

## Steps

1. `(cd packages/use-cases && timeout 120 npx vitest run chat/prepareMessage.test.ts); echo exit=$?`
   **Expect:** 10 passed, `exit=0`. The tests expect `ok({ conversation, message, reply })` and
   `err("blank")`, `err("archived")`, `err("replying")`, `err("unavailable")` (clock or IDs throw).
2. `git grep -n "PrepareMessageResult" -- packages apps; echo exit=$?`
   **Expect:** no output, `exit=1`: the old type and its export are gone.
3. Open `http://localhost:5204/assistant`. Type only spaces and a newline in the "Message" box, then
   press Enter.
   **Expect:** nothing is sent. The page still says "Ask the Assistant anything.", the Conversation
   has no Messages, the Send button is greyed out, and the spaces stay in the box.
   (screenshot: `02-blank-refused.png`)
4. Clear the box, type `Hello from b3` and press Enter.
   **Expect:** a "User" bubble with "Hello from b3" appears on the right, then an "Assistant" Reply
   echoes "Hello from b3" and finishes (no `▍` cursor). The box is empty again.
   (screenshot: `03-sent-and-replied.png`)

Steps 3 and 4 are scripted: with the server up,
`(cd apps/web && PORT=5204 timeout 120 node --input-type=module < ../../.verification/feat-result-ports/b3-prepare-message/record.mjs); echo exit=$?`
prints the checks (`blank: articles in the Conversation = 0`, `sent: Assistant article =
"AssistantHello from b3"`, …) and `exit=0`, and writes `01-empty.png`, `02-blank-refused.png`,
`03-sent-and-replied.png` and `flow.webm` into this folder (log: `record.log`).

5. `(cd apps/web && timeout 300 npx vitest run test/talking-to-the-assistant.test.tsx); echo exit=$?`
   **Expect:** 8 passed, `exit=0`. One of them, "keeps the User's text in the Composer when the
   Message cannot be sent", gives the app an ID port that throws, so `prepareMessage` returns
   `err("unavailable")` and the app sends nothing.

## Not covered

- In the real app, a blank Message is stopped by the Composer (Send is disabled for blank text)
  before `prepareMessage` runs, so step 3 shows the User-facing behaviour, not the `err("blank")`
  branch itself. Step 1 covers that branch; step 5 covers the app's `err` branch through
  `err("unavailable")`.
- The "archived" and "replying" Refusals can't be reached from the UI either (the Composer is
  disabled or shows Stop), so they are covered only by step 1.
