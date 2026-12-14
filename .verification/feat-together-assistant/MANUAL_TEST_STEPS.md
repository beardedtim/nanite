# Manual test steps: a real Assistant, behind the API

The web app's Assistant is now the Assistant service (`services/assistant`), reached through the API.
With no key it runs a fake that echoes; with a Together AI key it calls Together. These steps cover
the whole change as a person runs it, from the repo root. The node folders (inside `evidence.tar.xz`) hold each part's own
steps and tests.

## Setup

1. Docker running, `pnpm install`, and no `services/assistant/.env` (check:
   `test -e services/assistant/.env && echo exists || echo absent` → `absent`; if it exists, move it
   aside for steps 1–9 and put it back for step 10).
2. In terminal 1: `task dev`
   **Expect**, among the interleaved output, within about 30 s:
   - `Model: a fake that echoes (set TOGETHER_API_KEY in services/assistant/.env to use Together AI)`
   - `Listening on http://127.0.0.1:8788` (the Assistant service)
   - `Listening on http://localhost:8787` (the API)
   - `Local:   http://localhost:5173/` (the web app)

   (evidence: `final-task-dev.log`, from the orchestrator's run of `task dev` on the final commit; the wiring-and-docs node ran the three
   tasks `task dev:api`, `task dev:assistant`, `task dev:web` separately, see `SUMMARY.md`)

Leave it running. Run the commands below in terminal 2, at the repo root.

## Steps

1. **A4, a Reply through the API.** `task api:reply -- "hello there"`
   **Expect** exactly these six lines:

   ```
   {"type":"started"}
   {"type":"partStarted","kind":"text"}
   {"type":"textDelta","text":"hello "}
   {"type":"textDelta","text":"there"}
   {"type":"partFinished"}
   {"type":"finished"}
   ```

   The same check, scripted: `.verification/feat-together-assistant/wiring-and-docs/check-a4.sh`
   → ends `PASS`. (evidence: `final-a4.log`; `wiring-and-docs/a4-check.log`)

2. **A Feature Call through the API.** `task api:reply -- "search for grace"`
   **Expect** `{"type":"textDelta","text":"Searching for “grace”."}` and then
   `{"type":"featureCall","name":"search:start","args":{"query":"grace"}}`, ending
   `{"type":"finished"}`. (evidence: `api-reply-search.log`)

3. **`api:reply` needs a Message.** `task api:reply`
   **Expect** `Give the Message after --: task api:reply -- "hello there"` and a non-zero exit.

4. **A5, no token.** `curl -s -o /dev/null -w '%{http_code}' -X POST localhost:8787/v0/conversations/c1/replies -d '{}'`
   **Expect** `401`. (evidence: `final-a5.log`)

5. **A7, in the browser.** Open `http://localhost:5173/assistant`, click **Sign in**, sign in as
   `alice`, password `alice`. Type `hello there` in **Message** and click **Send**.
   **Expect** the User's `hello there`, then the Assistant's Reply: `Dialing the Assistant…`, then
   `hello` and, a moment later, `hello there` (word by word; the fake waits 300 ms, then 40 ms a
   word). Send comes back. (evidence: `final-a7-1-hello-there.jpg`)

6. **A7, Search.** Send `search for grace`.
   **Expect** the Reply `Searching for “grace”.` with `Opened Search for “grace”` under it, and the
   Workspace opens beside the Chat with **Search**, `grace` in its box and `Showing 2 of 2
   passages`. (evidence: `final-a7-2-search-for-grace.jpg`)

7. **A7, Stop.** Type or paste a long Message, such as
   `one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five twenty-six twenty-seven twenty-eight twenty-nine thirty thirty-one thirty-two thirty-three thirty-four thirty-five thirty-six thirty-seven thirty-eight thirty-nine forty forty-one forty-two forty-three forty-four forty-five forty-six forty-seven forty-eight forty-nine fifty`,
   click **Send**, wait until the button reads **Stop** (about half a second), then click **Stop** within
   about a second.
   **Expect** the Reply keeps the words shown so far (for example `one two … twelve`) with `Stopped`
   under it, and nothing more arrives. The service stored it the same way:
   `docker compose -f services/assistant/compose.yaml exec -T database psql -U postgres -d assistant -c "select position, role, left(parts::text, 70), outcome->>'state' from messages where conversation_id = (select conversation_id from messages where parts::text like '%forty-nine fifty%' order by created_at desc limit 1) order by position"`
   → the rows of this page's Conversation; the one after the `one two … fifty` User Message is
   `assistant` with the same words and `stopped`. (evidence:
   `final-a7-3-stop-mid-echo.jpg`, `final-a7-stored.log`)

8. **A6, the Assistant service is down.** Stop `task dev` in terminal 1 (Ctrl-C). Start the API
   and the web app only: `task dev:api` in terminal 1 and `task dev:web` in terminal 3. Then, in
   terminal 2:
   `curl -s -w '\n%{http_code}' -X POST -H "Authorization: Bearer $(task token)" -H 'content-type: application/json' -d '{"replyId":"r1","message":{"id":"m1","role":"user","parts":[{"kind":"text","text":"hi"}],"createdAt":"2026-12-13T00:00:00.000Z"},"previous":null}' localhost:8787/v0/conversations/c-down/replies`
   **Expect** `{"error":"The Assistant is unavailable."}` then `502`. (evidence:
   `final-a6.log`)

   In the browser (reload `http://localhost:5173/assistant` if the page went away), send
   `hello again`.
   **Expect** the Reply reads `The Assistant ran into a problem and could not finish its reply.`
   (evidence: `final-a6-browser-assistant-down.jpg`)

   Then stop terminals 1 and 3 (Ctrl-C) and run `task dev` in terminal 1 again. Send `back again`
   in the page (restarting the web app reloads it, so it is a new Conversation). **Expect** it echoes
   `back again`. (evidence: `final-a6-recovered.jpg`)

9. **A16, A21, A22, docs, tasks and wiring.**
   `.verification/feat-together-assistant/wiring-and-docs/check-docs-and-tasks.sh`
   **Expect** every line `ok`, then `PASS`. It lists the three A16 files, counts `Reply request` in
   the glossary (1), `services/assistant` in `ARCHITECTURE.md` (≥ 1) and `ARCH_DIAGRAMS.md` (≥ 1)
   and `ASSISTANT_URL` in `services/api/AGENTS.md` (≥ 1), shows the `task --list` lines for `dev`,
   `dev:otel`, `dev:assistant`, `assistant:logs`, `api:reply`, `test:slow`, and the
   `createHttpAssistantApi({ baseUrl: apiBaseUrl, accessToken: createOidcAccessToken(signInManager) })`
   lines of `apps/web/src/main.tsx`. (evidence: `a16-a21-a22-check.log`)

   `task --dry dev` and `task --dry dev:otel` → both list `pnpm dev:assistant` beside
   `pnpm dev:api` (`dev:otel`: `[dev:api:otel] pnpm dev:api`) and `pnpm dev`. (evidence:
   `task-dev-dry-run.log`, `task-dev-otel-dry-run.log`)

   `task assistant:logs` → follows the Assistant's Postgres (`database-1  | …` lines); Ctrl-C to stop.
   (evidence: `assistant-logs.log`)

10. **A15, with a real Together AI key. The User runs this; the builder had no key.** Stop
    `task dev`. Copy `services/assistant/.env.example` to `services/assistant/.env` and set
    `TOGETHER_API_KEY=<your key>`. Run `task dev`.
    **Expect** `Model: zai-org/GLM-5.3-Flash on Together AI` in the output, and the key on no line.
    In the browser at `http://localhost:5173/assistant` (signed in as alice):
    - Send `What does Augustine say about grace?`
      **Expect** a real answer that streams in, rendered as Markdown (paragraphs, and lists or
      emphasis if the model uses them), with no Feature Call.
    - Send `Find passages on humility`.
      **Expect** a short Reply and `Opened Search for “…”` under it, and the Workspace opens on
      **Search** with the model's query (for example `humility`).

    If a Reply fails, the page shows `The Assistant ran into a problem and could not finish its
    reply.`; terminal 1 shows the cause (`The Together AI call failed: …`, with the key replaced by
    `<TOGETHER_API_KEY>`). A long wait before the first words may be the model reasoning first (plan,
    Risks); `ASSISTANT_MODEL` in `.env` picks another model.

## Not covered

- Step 10 was not run by the builder: there is no key in this session, and the builder never writes
  `services/assistant/.env`.
- The tests (`pnpm code-check`, `pnpm test:slow`) are not manual steps; see `check.log` and
  `test-slow.log`.
- Each part's own steps (the service's error statuses, Stop races, the Together client on a stand-in
  server, the adapter's contract test) are in the node folders' `MANUAL_TEST_STEPS.md`.
