# Manual test steps: Chat and the Assistant screen

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-chat/evidence.tar.xz -C .verification/feat-chat`.

The whole `feat/chat` feature: a Navigation link to `/assistant`, where the User talks to a scripted
Assistant that echoes their Message back word by word, rendered as Markdown. The echo waits 40 ms
between words, so a Message of N words takes about N × 40 ms to come back: 15 words ≈ 0.6 s,
150 words ≈ 6 s.

A **long Message** below means `A long one: word1 word2 word3 … word150` (about 150 words, about 6 seconds
of Reply), which is what `record.mjs` sends. To get it, run this in the browser console and paste:
`copy("A long one: " + Array.from({ length: 150 }, (_, i) => "word" + (i + 1)).join(" "))`.

## Setup

```sh
cd /home/mothew/Projects/nanite
git switch feat/chat
pnpm install
pnpm dev            # Vite on http://localhost:5173 (port is fixed; stop anything else on it)
```

Use a desktop Chromium-based browser at about 1280x720. No data to seed: Conversations live in
memory only.

Recordings are in `.verification/feat-chat/`: `flow.webm` (the whole recorded flow, made by
`record.mjs`) and the numbered screenshots named below.

## Steps

1. Open http://localhost:5173/ and click **Assistant** in the top navigation.
   **Expect:** the URL is `/assistant`; the heading "Assistant"; the **Assistant** link is bold and
   underlined (current page); "Ask the Assistant anything." in the middle; an empty "Message" box
   with a greyed **Send** button at the bottom of the window. (recording: `01-assistant-empty.png`)

2. Click **Send** with the box empty, then type only spaces and click **Send** again.
   **Expect:** nothing is sent; the empty-state text stays.

3. Type the following into the Message box, pressing **Shift+Enter** (not Enter) at each line
   break, including twice after the first line:

   ```text
   # Shopping list

   - milk
   - **eggs** and `flour`
   - see [the recipe](https://example.com/recipe) for more
   ```

   **Expect:** Shift+Enter adds new lines in the box and sends nothing.

4. Press **Enter**.
   **Expect:** the box clears at once. A grey "User" bubble on the right shows a "Shopping list"
   heading and a bulleted list with bold "eggs", `flour` in code style and a blue link. Below it an
   "Assistant" Message fills in word by word with a block cursor (▍) under the text, "Assistant is
   replying…" below the Messages, and **Stop** where **Send** was. (recording:
   `02-markdown-streaming.png`)

5. Wait about a second (the Message is about 15 words).
   **Expect:** the Assistant's Message matches the User's (heading, list, bold, code, link); the
   cursor and "Assistant is replying…" are gone; **Send** is back. (recording:
   `03-markdown-finished.png`)

6. Click **the recipe** in either Message.
   **Expect:** it opens in a new tab; this tab stays on the Assistant with the Conversation intact.

7. Send `How do I use a <form> here? <b>not bold</b>` (type it, click **Send**).
   **Expect:** both Messages show the tags literally as text ("<form>", "<b>not bold</b>"); nothing
   is bold and no form appears.

8. Send `![a cat](https://example.com/cat.png)`.
   **Expect:** both Messages show the words "a cat" as text; no image loads (in DevTools → Network,
   no request to `example.com/cat.png`).

9. Paste the long Message (`A long one: word1 … word150`, about 6 s to echo) and click **Send**.
   After about a second, click **Stop**.
   **Expect:** the Reply stops growing at once; its text so far (for example "A long one: word1 …
   word33") stays, with "Stopped" under it;
   **Send** is back and "Assistant is replying…" is gone. (recording: `04-stopped.png`)

10. Paste another long Message and send it by **double-clicking Send** quickly. Wait about 7 s.
    **Expect:** the Message is sent once and the Reply streams to the end with no "Stopped": the
    second click does not Stop it (Stop ignores clicks for 0.4 s after Send turns into it).

11. Send another long Message, and within the 6 s it streams, scroll the Messages area **up** with
    the mouse wheel.
    **Expect:** the view stays where you scrolled while the Reply keeps growing below. Scroll back
    to the bottom: it follows the Reply again until it finishes.

12. Press **Tab** until the Messages area has a blue outline (it is named "Messages"), then press
    **Page Up** / **Up Arrow** and **Page Down** / **Down Arrow**.
    **Expect:** the Messages scroll with the keyboard; the heading and the Message box stay put.

13. With enough Messages to fill the window, check the page itself.
    **Expect:** only the Messages area scrolls; the navigation, the "Assistant" heading and the
    Message box with Send stay visible (no page scrollbar). (recording: `04-stopped.png`, where the
    first Messages have scrolled out of view under the heading)

14. Click **Notes** in the navigation, wait until the Notes page has loaded (not "Loading…": the
    Notes screen loads lazily the first time), then click **Assistant** again.
    **Expect:** the Notes page shows as before; back on Assistant, every Message is still there,
    including "Stopped" on the Stopped Reply, scrolled to the newest Message. (recording:
    `05-on-notes.png`, `06-conversation-kept.png`)

15. Send a long Message (150 words, about 6 s), click **Notes** at once while it is still replying,
    wait about 8 seconds, then click **Assistant**.
    **Expect:** the Reply carried on while you were away and is finished (no "Stopped").

16. Resize the browser window (or DevTools device toolbar) to 800x300 on `/assistant`.
    **Expect:** the page itself now scrolls; the Messages area keeps a usable height (several lines)
    above the Message box instead of shrinking to nothing; scrolling the page down reaches **Send**.
    (recording: `07-short-window.png` for the window, `08-short-window-full-page.png` for the whole
    page)

17. Reload the page (F5) on `/assistant`.
    **Expect:** the Conversation is gone: "Ask the Assistant anything." again (Conversations live in
    memory only in v1).

## Not covered

- **A failed Reply** (alert on the Message, partial text kept, sending again works): the echo
  script never fails, so it cannot be seen in the running app. Covered by
  `apps/web/test/talking-to-the-assistant.test.tsx` ("says when a Reply fails, and lets the User
  send again"), `packages/features/chat/chat.test.tsx` and `packages/use-cases/chat/sendMessageFailure.test.ts`.
- **A send that cannot start** (the clock or ID adapter throws): the text stays in the box. Covered
  by `apps/web/test/talking-to-the-assistant.test.tsx` ("keeps the User's text in the Composer…").
- **Archiving and unarchiving**: in the domain and the app's state only, with no button (Q26).
  Covered by `packages/use-cases/chat/archiveConversation.test.ts`, the `chatReducer` tests, and the
  archived Chat in `packages/features/chat/chat.test.tsx`. The app's `archive(id)` (Stop the Reply,
  then archive) has no UI and no test.
- Screen-reader announcements (the log, "Assistant is replying…", one announcement per settled
  Message) were not checked with a screen reader.
- Browsers other than Chromium, touch scrolling, and IME composition (Enter while composing).
