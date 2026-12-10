# Step 5: tests seen red

Each bug was applied by a script that backed up the source file, replaced one snippet, ran only the named tests (`pnpm vitest run <file> -t <pattern>` in `packages/features`), and restored the file in a `finally`.

## E1-empty-state

- Bug: `packages/features/chat/Chat.tsx`: emptied the empty-state text
- Run: `chat/chat.test.tsx -t 'invites the User'`
- Red:
  - × invites the User to ask when the Conversation is empty 15035ms
- Failure excerpt:

```text
      Tests  1 failed | 12 skipped (13)
   Duration  16.06s (tests 95%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > invites the User to ask when the Conversation is empty
VitestBrowserElementError: Cannot find element with locator: page.getByText('Ask the Assistant anything.')
- paragraph
- log "Conversation"
- status
- group:
```

## E2-empty-archived

- Bug: `packages/features/chat/Chat.tsx`: swapped which lifecycle gets "This Conversation has no Messages."
- Run: `chat/chat.test.tsx -t 'empty archived'`
- Red:
  - × does not invite questions in an empty archived Conversation 15040ms
- Failure excerpt:

```text
      Tests  1 failed | 12 skipped (13)
   Duration  16.08s (tests 94%, worker 4%, import 2%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > does not invite questions in an empty archived Conversation
VitestBrowserElementError: Cannot find element with locator: page.getByText('This Conversation has no Messages.')
- paragraph: Ask the Assistant anything.
- log "Conversation"
- status
- group:
```

## M1-messages

- Bug: `packages/features/chat/Chat.tsx`: gave the Transcript `messages: []` instead of the Chat's Messages
- Run: `chat/chat.test.tsx -t 'Stopped|labelled|failed Reply'`
- Red:
  - × shows the Messages, each labelled by its author 15042ms
  - × marks a Stopped Reply, keeping its text 14970ms
  - × shows a failed Reply's error as an alert 14965ms
- Failure excerpt:

```text
      Tests  3 failed | 10 skipped (13)
   Duration  46.00s (tests 98%, worker 1%, import 1%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > shows the Messages, each labelled by its author
VitestBrowserElementError: Cannot find element with locator: page.getByRole('log', { name: 'Conversation' }).getByRole('article', { name: 'User' })
- log "Conversation"
- status
- group:
  - text: Message
```

## S1-replying-status

- Bug: `packages/features/chat/Chat.tsx`: gave the Transcript `replying: false` always
- Run: `chat/chat.test.tsx -t 'offers Stop instead'`
- Red:
  - × shows that the Assistant is replying, and offers Stop instead of Send 15028ms
- Failure excerpt:

```text
      Tests  1 failed | 12 skipped (13)
   Duration  16.04s (tests 95%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > shows that the Assistant is replying, and offers Stop instead of Send
Error: expect(element).toHaveTextContent()
Expected element to have text content:
Received:
  - .vitest/attachments/failure-screenshots/chat.test.tsx/chromium-Chat---shows-that-the-Assistant-is-replying--and-offers-Stop-instead-of-Send.png
Caused by: Error: Matcher did not succeed in time.
```

## C1-composer-replying

- Bug: `packages/features/chat/Chat.tsx`: Composer state never `replying` (always `ready` unless Archived)
- Run: `chat/chat.test.tsx -t 'offers Stop instead|asks its parent to stop'`
- Red:
  - × shows that the Assistant is replying, and offers Stop instead of Send 15031ms
  - × asks its parent to stop the Reply 14970ms
- Failure excerpt:

```text
      Tests  2 failed | 11 skipped (13)
   Duration  31.02s (tests 97%, worker 2%, import 1%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > shows that the Assistant is replying, and offers Stop instead of Send
VitestBrowserElementError: Cannot find element with locator: page.getByRole('button', { name: 'Stop' })
- log "Conversation":
  - article "User":
    - paragraph: User
    - paragraph:
```

## C2-archived-wins

- Bug: `packages/features/chat/Chat.tsx`: checked `replying` before `archived` in `composerState`
- Run: `chat/chat.test.tsx -t 'offers no Stop once archived'`
- Red:
  - × offers no Stop once archived, even if a Reply is still ending 15037ms
- Failure excerpt:

```text
      Tests  1 failed | 12 skipped (13)
   Duration  16.07s (tests 94%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > offers no Stop once archived, even if a Reply is still ending
Error: expect(element).toBeDisabled()
Received element is not disabled:
  - .vitest/attachments/failure-screenshots/chat.test.tsx/chromium-Chat---offers-no-Stop-once-archived--even-if-a-Reply-is-still-ending.png
Caused by: Error: Matcher did not succeed in time.
  step          locator                                         start  duration  location
```

## C3-archived

- Bug: `packages/features/chat/Chat.tsx`: Archived mapped to Composer `ready`
- Run: `chat/chat.test.tsx -t 'read but not written'`
- Red:
  - × can be read but not written to once archived 15030ms
- Failure excerpt:

```text
      Tests  1 failed | 12 skipped (13)
   Duration  16.07s (tests 94%, worker 4%, import 2%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > can be read but not written to once archived
Error: expect(element).toBeDisabled()
Received element is not disabled:
  - .vitest/attachments/failure-screenshots/chat.test.tsx/chromium-Chat---can-be-read-but-not-written-to-once-archived.png
Caused by: Error: Matcher did not succeed in time.
  step                locator                                                                                      start  duration  location
```

## P1-send-text

- Bug: `packages/features/chat/Chat.tsx`: sent `text.trim()` instead of the text as typed
- Run: `chat/chat.test.tsx -t 'exactly what the User typed'`
- Red:
  - × asks its parent to send exactly what the User typed 240ms
- Failure excerpt:

```text
      Tests  1 failed | 12 skipped (13)
   Duration  1.24s (worker 49%, import 30%, tests 22%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > asks its parent to send exactly what the User typed
AssertionError: expected [ [ 'send', …(1) ] ] to strictly equal [ [ 'send', …(1) ] ]
  - .vitest/attachments/failure-screenshots/chat.test.tsx/chromium-Chat---asks-its-parent-to-send-exactly-what-the-User-typed.png
- Expected
+ Received
-     "  Hello, **Assistant**
```

## P2-send-refused

- Bug: `packages/features/chat/Chat.tsx`: returned `true` to the Composer whatever the parent answered
- Run: `chat/chat.test.tsx -t 'refuses the send'`
- Red:
  - × keeps the User's text when its parent refuses the send 15004ms
- Failure excerpt:

```text
      Tests  1 failed | 12 skipped (13)
   Duration  16.02s (tests 94%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > keeps the User's text when its parent refuses the send
Error: expect(element).toHaveValue(Hello)
Expected the element to have value:
Received:
  - .vitest/attachments/failure-screenshots/chat.test.tsx/chromium-Chat---keeps-the-User-s-text-when-its-parent-refuses-the-send.png
Caused by: Error: Matcher did not succeed in time.
```

## P3-stop

- Bug: `packages/features/chat/Chat.tsx`: gave the Composer a `stop` that does nothing
- Run: `chat/chat.test.tsx -t 'asks its parent to stop'`
- Red:
  - × asks its parent to stop the Reply 248ms
- Failure excerpt:

```text
      Tests  1 failed | 12 skipped (13)
   Duration  1.25s (worker 48%, import 30%, tests 22%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > asks its parent to stop the Reply
AssertionError: expected [] to strictly equal [ [ 'stop' ] ]
  - .vitest/attachments/failure-screenshots/chat.test.tsx/chromium-Chat---asks-its-parent-to-stop-the-Reply.png
- Expected
+ Received
- [
```

## P4-no-provider

- Bug: `packages/features/chat/ChatContext.ts`: changed the missing-provider error message
- Run: `chat/chat.test.tsx -t 'without a provider'`
- Red:
  - × fails loudly without a provider 150ms
- Failure excerpt:

```text
      Tests  1 failed | 12 skipped (13)
   Duration  1.16s (worker 53%, import 32%, tests 15%)
 FAIL  |chromium| chat/chat.test.tsx > Chat > fails loudly without a provider
AssertionError: expected [Function] to throw error including 'useChat must be used inside a <ChatCo…' but got 'missing'
  - .vitest/attachments/failure-screenshots/chat.test.tsx/chromium-Chat---fails-loudly-without-a-provider.png
Expected: "useChat must be used inside a <ChatContext> provider"
Received: "missing"
    181|     ).rejects.toThrow("useChat must be used inside a <ChatContext> pro…
```

## L1-composer-in-view

- Bug: `packages/features/chat/Chat.tsx`: removed `overflowY="auto"` from the scroll area
- Run: `chat/chat-scrolling.test.tsx -t 'opens at the newest'`
- Red:
  - × opens at the newest Message, with the Composer in view 15033ms
- Failure excerpt:

```text
      Tests  1 failed | 4 skipped (5)
   Duration  16.04s (tests 95%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > opens at the newest Message, with the Composer in view
Error: expect(element).toBeInViewport()
Received element is not in viewport (actual ratio: 0.000):
  - .vitest/attachments/failure-screenshots/chat-scrolling.test.tsx/chromium-Chat-scrolling---opens-at-the-newest-Message--with-the-Composer-in-view.png
Caused by: Error: Matcher did not succeed in time.
  step            locator                        start  duration  location
```

## F1-follow

- Bug: `packages/features/chat/useStickToBottom.ts`: ResizeObserver no longer scrolls to the bottom
- Run: `chat/chat-scrolling.test.tsx -t 'streams in|opens at the newest'`
- Red:
  - × opens at the newest Message, with the Composer in view 15029ms
  - × follows a Reply as it streams in 14969ms
  - × stays where the User scrolled up to while a Reply streams in 14965ms
- Failure excerpt:

```text
      Tests  3 failed | 2 skipped (5)
   Duration  45.96s (tests 98%, worker 1%, import 1%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > opens at the newest Message, with the Composer in view
Error: expect(element).toBeInViewport()
Received element is not in viewport (actual ratio: 0.000):
  - .vitest/attachments/failure-screenshots/chat-scrolling.test.tsx/chromium-Chat-scrolling---opens-at-the-newest-Message--with-the-Composer-in-view.png
Caused by: Error: Matcher did not succeed in time.
  step            locator                        start  duration  location
```

## F2-race

- Bug: `packages/features/chat/useStickToBottom.ts`: naive check: any scroll event not at the bottom stops following (the race fixed in this step)
- Run: `chat/chat-scrolling.test.tsx -t 'streams in'`
- Red:
  - × follows a Reply as it streams in 15030ms
- Failure excerpt:

```text
      Tests  1 failed | 1 passed | 3 skipped (5)
   Duration  16.12s (tests 95%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > follows a Reply as it streams in
Error: expect(element).toBeInViewport()
Received element is not in viewport (actual ratio: 0.000):
  - .vitest/attachments/failure-screenshots/chat-scrolling.test.tsx/chromium-Chat-scrolling---follows-a-Reply-as-it-streams-in.png
Caused by: Error: Matcher did not succeed in time.
  step            locator                        start  duration  location
```

## F3-scrolled-up

- Bug: `packages/features/chat/useStickToBottom.ts`: scrolling up never stops following
- Run: `chat/chat-scrolling.test.tsx -t 'stays where the User scrolled'`
- Red:
  - × stays where the User scrolled up to while a Reply streams in 15045ms
- Failure excerpt:

```text
      Tests  1 failed | 4 skipped (5)
   Duration  16.03s (tests 95%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > stays where the User scrolled up to while a Reply streams in
Error: expect(element).toBeInViewport()
Received element is not in viewport (actual ratio: 0.000):
  - .vitest/attachments/failure-screenshots/chat-scrolling.test.tsx/chromium-Chat-scrolling---stays-where-the-User-scrolled-up-to-while-a-Reply-streams-in.png
Caused by: Error: Matcher did not succeed in time.
  step            locator                         start  duration  location
```

## F4-back-down

- Bug: `packages/features/chat/useStickToBottom.ts`: reaching the bottom again never resumes following
- Run: `chat/chat-scrolling.test.tsx -t 'scrolls back down'`
- Red:
  - × follows again once the User scrolls back down 15031ms
- Failure excerpt:

```text
      Tests  1 failed | 4 skipped (5)
   Duration  16.04s (tests 94%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > follows again once the User scrolls back down
Error: expect(element).toBeInViewport()
Received element is not in viewport (actual ratio: 0.000):
  - .vitest/attachments/failure-screenshots/chat-scrolling.test.tsx/chromium-Chat-scrolling---follows-again-once-the-User-scrolls-back-down.png
Caused by: Error: Matcher did not succeed in time.
  step            locator                         start  duration  location
```

## F5-stick-on-send

- Bug: `packages/features/chat/Chat.tsx`: an accepted send no longer scrolls to the bottom
- Run: `chat/chat-scrolling.test.tsx -t 'after they send it'`
- Red:
  - × shows the User's new Message after they send it from higher up 15010ms
- Failure excerpt:

```text
      Tests  1 failed | 4 skipped (5)
   Duration  15.99s (tests 95%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > shows the User's new Message after they send it from higher up
Error: expect(element).toBeInViewport()
Received element is not in viewport (actual ratio: 0.000):
  - .vitest/attachments/failure-screenshots/chat-scrolling.test.tsx/chromium-Chat-scrolling---shows-the-User-s-new-Message-after-they-send-it-from-higher-up.png
Caused by: Error: Matcher did not succeed in time.
  step            locator                                          start  duration  location
```

After the run, `git diff --stat` showed only the intended change to `packages/features/index.ts` (the `chat/` files are new and untracked), and all 58 features tests pass again (`repeat-runs.log`), so every source file was restored.

Also seen before the fix: with the F2 naive check in the source, the original "follows a Reply as it streams in" (one rerender after the first assertion) failed 4 of 6 runs; the test now rerenders twice before the first frame and fails 5 of 5 runs with the naive check, passes 5 of 5 with the fix.

## Re-run after lint fixes

Lint then asked for two test-only changes: regex text matchers became the equivalent substring matchers (`toMatchTextContent("It is 4.")`), and the paragraph counts got named constants. M1, C3, F1 and F2 were applied again to the final tests and went red again:

- M1: × shows the Messages, each labelled by its author; × marks a Stopped Reply, keeping its text; × shows a failed Reply's error as an alert
- C3: × can be read but not written to once archived
- F1: × opens at the newest Message, with the Composer in view; × follows a Reply as it streams in; × stays where the User scrolled up to while a Reply streams in
- F2: × follows a Reply as it streams in

The sources were restored again (`git status` shows only `packages/features/index.ts` modified, `chat/` untracked).

## Review round 1

Same script, run one at a time with nothing else running. Bugs applied to the round-1 code:

### R1-S1-small-steps

- Bug: `packages/features/chat/useStickToBottom.ts`: restored the round-0 order (near-the-bottom check before the direction check)
- Run: `chat/chat-scrolling.test.tsx -t 'small steps'`
- Red:
  - × stays where the User scrolls up to in small steps while a Reply streams in 15028ms
- Failure excerpt:

```text
      Tests  1 failed | 6 skipped (7)
   Duration  16.02s (tests 95%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > stays where the User scrolls up to in small steps while a Reply streams in
Error: expect(element).not.toBeInViewport()
Received element is in viewport (actual ratio: 1.000):
  - .vitest/attachments/failure-screenshots/chat-scrolling.test.tsx/chromium-Chat-scrolling---stays-where-the-User-scrolls-up-to-in-small-steps-while-a-Reply-streams-in.png
```

### R1-F2-race

- Bug: `packages/features/chat/useStickToBottom.ts`: naive check on the new code: any scroll event away from the bottom stops following
- Run: `chat/chat-scrolling.test.tsx -t 'streams in$'`
- Red:
  - × follows a Reply as it streams in 15035ms
  - × stays where the User scrolls up to in small steps while a Reply streams in 14969ms
- Failure excerpt:

```text
      Tests  2 failed | 1 passed | 4 skipped (7)
   Duration  31.07s (tests 98%, import 1%, worker 1%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > follows a Reply as it streams in
Error: expect(element).toBeInViewport()
Received element is not in viewport (actual ratio: 0.000):
  - .vitest/attachments/failure-screenshots/chat-scrolling.test.tsx/chromium-Chat-scrolling---follows-a-Reply-as-it-streams-in.png
```

### R1-F3-scrolled-up

- Bug: `packages/features/chat/useStickToBottom.ts`: an upward scroll never stops following
- Run: `chat/chat-scrolling.test.tsx -t 'stays where'`
- Red:
  - × stays where the User scrolled up to while a Reply streams in 15036ms
  - × stays where the User scrolls up to in small steps while a Reply streams in 14969ms
- Failure excerpt:

```text
      Tests  2 failed | 5 skipped (7)
   Duration  31.03s (tests 98%, import 1%, worker 1%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > stays where the User scrolled up to while a Reply streams in
Error: expect(element).toBeInViewport()
Received element is not in viewport (actual ratio: 0.000):
  - .vitest/attachments/failure-screenshots/chat-scrolling.test.tsx/chromium-Chat-scrolling---stays-where-the-User-scrolled-up-to-while-a-Reply-streams-in.png
```

### R1-F4-back-down

- Bug: `packages/features/chat/useStickToBottom.ts`: reaching the bottom again never resumes following
- Run: `chat/chat-scrolling.test.tsx -t 'scrolls back down'`
- Red:
  - × follows again once the User scrolls back down 15031ms
- Failure excerpt:

```text
      Tests  1 failed | 6 skipped (7)
   Duration  16.02s (tests 95%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > follows again once the User scrolls back down
Error: expect(element).toBeInViewport()
Received element is not in viewport (actual ratio: 0.000):
  - .vitest/attachments/failure-screenshots/chat-scrolling.test.tsx/chromium-Chat-scrolling---follows-again-once-the-User-scrolls-back-down.png
```

### R1-S2-no-name

- Bug: `packages/features/chat/Chat.tsx`: removed `aria-label="Messages"` from the scroll area
- Run: `chat/chat-scrolling.test.tsx -t 'keyboard Users'`
- Red:
  - × lets keyboard Users reach the Messages and scroll back through them 15054ms
- Failure excerpt:

```text
      Tests  1 failed | 6 skipped (7)
   Duration  16.06s (tests 95%, worker 3%, import 2%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > lets keyboard Users reach the Messages and scroll back through them
VitestBrowserElementError: Cannot find element with locator: page.getByRole('group', { name: 'Messages' })
- group:
  - log "Conversation":
```

### R1-S2-no-role

- Bug: `packages/features/chat/Chat.tsx`: removed `role="group"` from the scroll area
- Run: `chat/chat-scrolling.test.tsx -t 'keyboard Users'`
- Red:
  - × lets keyboard Users reach the Messages and scroll back through them 15046ms
- Failure excerpt:

```text
      Tests  1 failed | 6 skipped (7)
   Duration  16.02s (tests 96%, import 2%, worker 2%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > lets keyboard Users reach the Messages and scroll back through them
VitestBrowserElementError: Cannot find element with locator: page.getByRole('group', { name: 'Messages' })
- log "Conversation":
  - article "User":
```

### R1-S2-no-tabindex

- Bug: `packages/features/chat/Chat.tsx`: removed `tabIndex={0}` from the scroll area
- Run: `chat/chat-scrolling.test.tsx -t 'keyboard Users'`
- Red:
  - × lets keyboard Users reach the Messages and scroll back through them 15040ms
- Failure excerpt:

```text
      Tests  1 failed | 6 skipped (7)
   Duration  16.03s (tests 96%, import 2%, worker 2%)
 FAIL  |chromium| chat/chat-scrolling.test.tsx > Chat scrolling > lets keyboard Users reach the Messages and scroll back through them
Error: expect(element).toHaveAttribute("tabindex", "0") // element.getAttribute("tabindex") === "0"
Expected the element to have attribute:
Received:
```

Note on R1-S2-no-tabindex: a first run without the `tabindex` assertion stayed green, because Chromium makes any scroller keyboard-focusable on its own. The test now also asserts `tabindex="0"` (what WebKit needs), and went red as shown.

The S1 test was also seen red against the unchanged round-0 hook before the fix (× stays where the User scrolls up to in small steps while a Reply streams in; `Received element is in viewport (actual ratio: 1.000)`).

Sources restored after each run: `git status` shows only `packages/features/index.ts` modified and `chat/` untracked; the features suite passes 60/60 (`repeat-runs.log`).
