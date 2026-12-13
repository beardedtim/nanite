# Manual test steps: Chat and notes domain rules move into use-cases

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/refactor-domain-owns-chat-rules/evidence.tar.xz -C .verification/refactor-domain-owns-chat-rules`.

This branch moves the Chat and notes rules out of the web app's state hooks and into
`@nanite/use-cases`:

- `prepareMessage` decides whether a Message is sent.
- `sendMessage` and the notes use-cases never throw from their own work.
- Archiving a Conversation Stops its Reply.

The app now only folds events. **Nothing the User sees should change.** Steps 1–6 check the real
app. Steps 7–11 check the rules, using commands.

## Setup

```sh
cd /home/mothew/Projects/nanite
git switch refactor/domain-owns-chat-rules
pnpm install
pnpm dev            # Vite on http://localhost:5173
```

Use a desktop Chromium browser at about 1280×720, in a private window so localStorage notes start
empty. The dev app's Assistant echoes your Message back word by word, about 40 ms a word.

A **long Message** means `A long one: word1 … word150`. To get it, run this in the browser console
and paste the result into the Message box:
`copy("A long one: " + Array.from({ length: 150 }, (_, i) => "word" + (i + 1)).join(" "))`.

To re-run steps 1–6 automatically with the dev server up:
`cd apps/web && PORT=5173 node --input-type=module < ../../.verification/refactor-domain-owns-chat-rules/record.mjs`.
It prints what it saw (`record-output.log`), and writes the screenshots and `flow.webm`.

## Steps

1. Open http://localhost:5173/assistant. Type `Hello there` in **Message** and press Enter.
   **Expect:** the Message box clears. The Reply echoes "Hello there" with "Assistant is replying…"
   under it, then finishes, and **Send** is back. (recording: `01-sent-and-finished.png`)
2. Paste the long Message and press Enter. Wait about 1 s, then click **Stop**.
   **Expect:** the Reply stops part way (for example "… word23"), shows "Stopped" and keeps its
   words. **Send** is back. (recording: `02-stopped.png`)
3. Type only three spaces and press Enter.
   **Expect:** no new User Message, and the spaces stay in the Message box.
4. Paste the long Message, press Enter, then at once type `Second try` and press Enter again.
   **Expect:** only one new User Message. `Second try` stays in the box, and **Stop** shows while the
   Reply streams. Click **Stop**. (recording: `03-double-send.png`)
5. Click **Notes**, then **New note**. Type `Shopping list` in **Title**, then click **Notes** in the
   top navigation.
   **Expect:** the URL is `/notes`, "Shopping list" is in the list, "Select a note" shows, and no
   error is shown. (recording: `04-note-listed.png`)
6. Click **Assistant**.
   **Expect:** the Conversation from steps 1–4 is still there (3 User Messages).
7. Run `timeout 600 pnpm code-check; echo exit=$?`
   **Expect:** `exit=0`, with no warnings or infos. The test counts are use-cases 133,
   components 34, adapters 65, widgets 39, features 60, apps/web 33.
8. Run:
   `grep -nE 'type ===|replyFailed|catch|watchedPorts|text\.trim' apps/web/src/state/useConversationsState.ts; echo exit=$?; grep -nE 'notesFailed|unexpectedFailure|catch' apps/web/src/state/useNotesState.ts; echo exit=$?`
   **Expect:** two lines, `exit=1` and `exit=1`, with no matches: the app neither reads nor builds
   events.
9. Run `grep -rn sendRefusal packages apps --include='*.ts' --include='*.tsx' | grep -v node_modules`
   **Expect:** matches only in `packages/use-cases/chat/prepareMessage.ts`. `sendRefusal` is not
   exported.
10. Run `git diff --stat main -- packages/features packages/widgets packages/components apps/web/test`
    **Expect:** no output. No feature, widget or component changed, and no app test changed.
11. Run `timeout 300 pnpm --filter @nanite/use-cases exec vitest run chat/chatReducerEndings.test.ts chat/prepareMessage.test.ts chat/sendMessage notes/neverThrows.test.ts`
    **Expect:** exit 0, 7 files and 67 tests passed. These cover Stop-on-Archive, the refusals, and
    the "never throws" guarantees.

## Not covered

- **A failed Reply, or a failed notes load or save.** The dev app can't cause either. The app tests
  cover them: `talking-to-the-assistant.test.tsx` and `recovering-from-storage-errors.test.tsx`.
- **Archive.** No screen exposes it. It's covered at the reducer seam (step 11).
- **A Message Refused as "unavailable".** The dev app can't cause it. `prepareMessage.test.ts` and
  the app test with broken IDs cover it.
- **The store's guard against two sends in one tick.** No automated test covers it. It's shown only
  by the probe in `prepare-message/run-guard-probe.sh`, which was run in that node's worktree.
