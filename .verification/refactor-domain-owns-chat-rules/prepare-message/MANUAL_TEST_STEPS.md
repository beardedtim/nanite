# Manual test steps: `prepareMessage` decides whether a Message is sent; the app's Chat store is a plain pipe

Nothing the User sees should change. Steps 1–4 check the Chat still behaves as before in the real
app; steps 5–9 run the new use-case and check the app no longer reads events.

## Setup

```sh
cd <the checkout holding this node's commit>
pnpm install
pnpm --filter @nanite/app-web exec vite --port 5203 --strictPort
```

Open http://localhost:5203/assistant. The dev app uses the echo Assistant (it repeats your Message
word by word, about 40 ms a word).

A **long Message** below means `A long one: word1 word2 … word150` (150 words, about 6 s to echo).
To get it, paste this into the browser console and paste the clipboard into the Message box:
`copy("A long one: " + Array.from({ length: 150 }, (_, i) => "word" + (i + 1)).join(" "))`

## Steps

1. At http://localhost:5203/assistant, type `Hello there` in the **Message** box and press Enter.
   **Expect:** the Message box clears; a "User" Message "Hello there" appears; the "Assistant" Reply
   echoes "Hello there" word by word with "Assistant is replying…" under it, then finishes and
   **Send** is back. (recording: `01-sent-and-finished.png`)
2. Paste the long Message and press Enter. Wait about 1 second, then click **Stop**.
   **Expect:** the Reply stops growing, keeps its words so far (for example "… word23"), shows
   "Stopped" under it, and **Send** is back. (recording: `02-stopped.png`)
3. Type only spaces (`   `) in the Message box and press Enter.
   **Expect:** nothing is sent (no new "User" Message); the spaces stay in the Message box.
   Spaces are invisible in `03-blank-kept.png`; the evidence that they are kept is
   `record-output.log` line 3 (`composer: "   "`). This is a "nothing visible changed" check only:
   with blank text **Send** is `aria-disabled` and the Composer never calls the store, so blank text
   never reaches `prepareMessage` in the UI. The `"blank"` refusal itself is covered by
   `prepareMessage.test.ts` (step 5).
4. Clear the box, paste the long Message, press Enter, then at once type `Second try` and press Enter
   again.
   **Expect:** only the long Message is sent (one new "User" Message); `Second try` stays in the
   Message box; the Reply keeps streaming with **Stop** showing. Click **Stop** afterwards.
   (recording: `04-double-send.png`)
   What this checks: the Composer (once Stop shows, its `canSend` blocks a second Enter) and, behind
   it, the domain's `"replying"` refusal (`messageSent` is already folded by then). It does **not**
   reach the store's synchronous guard (`controllers.has(id)` in `useConversationsState.send`); step
   10 does.
5. Run `timeout 300 pnpm --filter @nanite/use-cases exec vitest run chat/prepareMessage.test.ts`
   **Expect:** exit code 0; "Tests 10 passed (10)" (prepares with fresh IDs; keeps text as typed;
   Refuses blank text ×3; Refuses Archived; Refuses while replying; Refuses when the time cannot be
   read; Refuses when no ID can be made; draws no ID for a Refused Message).
6. Run `timeout 300 pnpm --filter @nanite/use-cases exec vitest run chat/sendMessage`
   **Expect:** exit code 0; "Test Files 4 passed (4)", "Tests 30 passed (30)".
7. Run `timeout 300 pnpm --filter @nanite/app-web exec vitest run && git diff --stat HEAD~1 -- apps/web/test`
   (on the node's commit; before commit use `git diff --stat HEAD -- apps/web/test`)
   **Expect:** exit code 0; "Tests 33 passed (33)"; the `git diff` prints nothing (app tests
   unchanged).
8. Run `grep -nE 'type ===|replyFailed|catch|watchedPorts|text\.trim' apps/web/src/state/useConversationsState.ts; echo "exit=$?"`
   **Expect:** only `exit=1` is printed (no matches).
9. Run `grep -rn "sendRefusal" packages apps --include='*.ts' --include='*.tsx' | grep -v node_modules; grep -c sendRefusal packages/use-cases/index.ts`
   **Expect:** every match is in `packages/use-cases/chat/prepareMessage.ts` (two lines: the
   function and its one call, neither exported); the second command prints `0`.

10. Run `bash .verification/refactor-domain-owns-chat-rules/prepare-message/run-guard-probe.sh`
    (evidence-only probe: it copies `guard-probe.test.tsx` into `apps/web/test` for one run and
    removes it; it is not part of `pnpm test` or `code-check`.)
    **Expect:** a line `PROBE results=[true,false] userMessages=1 assistantReplyCalls=1`, `vitest
    exit=0`, and `worktree outside .verification: unchanged (git status and checksums identical)`.
    Two `store.send` calls in the same tick: only the first is accepted. With the guard removed
    (`if (false && controllers.has(id))`) it prints `results=[true,true] userMessages=2
    assistantReplyCalls=2` and fails, while `talking-to-the-assistant.test.tsx` still passes 6/6
    (`guard-probe.log`).

To re-run steps 1–4 automatically: with the dev server up on 5203,
`cd apps/web && PORT=5203 node --input-type=module < <abs path>/.verification/refactor-domain-owns-chat-rules/prepare-message/record.mjs`
prints what it saw (`record-output.log`) and writes the screenshots and `flow.webm`.

## Not covered

- A Message Refused as "unavailable" (clock or ID port failing): the dev app cannot cause it. It is
  covered by `prepareMessage.test.ts` and the app test "keeps the User's text in the Composer when
  the Message cannot be sent" (`apps/web/test/talking-to-the-assistant.test.tsx`).
- A failed Reply: the echo Assistant never fails. Covered by "says when a Reply fails, and lets the
  User send again" in the same app test file.
- The store's synchronous guard has no automated test (no seam in TESTING.md reaches it); only the
  probe in step 10 shows it.
- An Archived Conversation: no screen exposes Archive (covered at the reducer and `prepareMessage`
  seams).
