# Step 4: tests seen red

Each bug was applied by a script (`red.py`) that backed up the source, ran only the named test, and restored the file in a `finally`.

## T1-author-label

- Bug: transcript/Transcript.tsx: removed `aria-labelledby` from each Message
- Red test: "shows each Message in order, labelled by its author"
- Failure excerpt:

```text
× shows each Message in order, labelled by its author 15014ms
Tests  1 failed | 9 skipped (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).X()
Expected element to have accessible name:
```

## T2-failed-alert

- Bug: transcript/Transcript.tsx: removed `role="alert"` from the error text
- Red test: "shows a failed Reply's text and its error as an alert"
- Failure excerpt:

```text
× shows a failed Reply's text and its error as an alert 15012ms
Tests  1 failed | 9 skipped (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
VitestBrowserElementError: Cannot find element with locator: page.getByRole('log', { name: 'Conversation' }).getByRole('article', { name: 'Assistant' }).getByRole('alert')
Caused by: Error: Matcher did not succeed in time.
```

## T3-stopped

- Bug: transcript/Transcript.tsx: emptied the "Stopped" text
- Red test: "shows a Stopped Reply's text, marked Stopped"
- Failure excerpt:

```text
× shows a Stopped Reply's text, marked Stopped 15010ms
Tests  1 failed | 9 skipped (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
VitestBrowserElementError: Cannot find element with locator: page.getByRole('log', { name: 'Conversation' }).getByRole('article', { name: 'Assistant' }).getByText('Stopped')
Caused by: Error: Matcher did not succeed in time.
```

## T4-cursor-last-text

- Bug: transcript/Transcript.tsx: `streaming={inProgress}` on every Part
- Red test: "shows a cursor after the last text of a Reply in progress only"
- Failure excerpt:

```text
× shows a cursor after the last text of a Reply in progress only 15030ms
Tests  1 failed | 9 skipped (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: strict mode violation: page.getByRole('log', { name: 'Conversation' }).getByText('▍') resolved to 2 elements:
Caused by: Error: Matcher did not succeed in time.
```

## T5-empty-reply-cursor

- Bug: transcript/Transcript.tsx: removed the empty streaming Markdown for a Reply with no Parts
- Red test: "shows a cursor for a Reply that has said nothing yet"
- Failure excerpt:

```text
× shows a cursor for a Reply that has said nothing yet 15015ms
Tests  1 failed | 9 skipped (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
VitestBrowserElementError: Cannot find element with locator: page.getByRole('log', { name: 'Conversation' }).getByRole('article', { name: 'Assistant' }).getByText('▍')
Caused by: Error: Matcher did not succeed in time.
```

## T6-busy-live

- Bug: transcript/Transcript.tsx: removed `aria-busy` from the Reply in progress
- Red test: "keeps a Reply in progress out of the announcements until it settles"
- Failure excerpt:

```text
× keeps a Reply in progress out of the announcements until it settles 15032ms
Tests  1 failed | 9 skipped (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).toHaveAttribute("aria-busy", "true") // element.getAttribute("aria-busy") === "true"
Expected the element to have attribute:
```

## T7-status

- Bug: transcript/Transcript.tsx: status always reads "Assistant is replying…"
- Red test: "says the Assistant is replying, outside the log, while it is"
- Failure excerpt:

```text
× says the Assistant is replying, outside the log, while it is 15016ms
Tests  1 failed | 9 skipped (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).toHaveTextContent()
Expected element to have text content:
```

## T8-provider

- Bug: transcript/Transcript.tsx: read a default instead of `useTranscript()`
- Red test: "fails loudly without a provider"
- Failure excerpt:

```text
× fails loudly without a provider 152ms
Tests  1 failed | 9 skipped (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: promise resolved "{ …(14) }" instead of rejecting
- Expected
```

## C1-clear-after-send

- Bug: composer/Composer.tsx: removed `setDraft("")` after `send`
- Red test: "sends what the user typed and clears it"
- Failure excerpt:

```text
× sends what the user typed and clears it 14998ms
Tests  1 failed | 7 skipped (8)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).toHaveValue()
Expected the element to have value:
```

## C2-shift-enter

- Bug: composer/Composer.tsx: removed the `event.shiftKey` check
- Red test: "sends on Enter and adds a new line on Shift+Enter"
- Failure excerpt:

```text
× sends on Enter and adds a new line on Shift+Enter 15010ms
Tests  1 failed | 7 skipped (8)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).toHaveValue(First line
Expected the element to have value:
```

## C3-blank

- Bug: composer/Composer.tsx: `canSend` ignores blank text
- Red test: "never sends blank text"
- Failure excerpt:

```text
× never sends blank text 15028ms
Tests  1 failed | 7 skipped (8)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).toHaveAttribute("aria-disabled", "true") // element.getAttribute("aria-disabled") === "true"
Expected the element to have attribute:
```

## C4-stop

- Bug: composer/Composer.tsx: never shows Stop (`state === "never"`)
- Red test: "offers Stop instead of Send while the Assistant is replying"
- Failure excerpt:

```text
× offers Stop instead of Send while the Assistant is replying 15021ms
Tests  1 failed | 7 skipped (8)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).not.toBeInTheDocument()
expected document not to contain element, found <button
```

## C5-typing-during-reply

- Bug: composer/Composer.tsx: `canSend` true while replying
- Red test: "lets the user write the next Message during a Reply, and send it once it ends"
- Failure excerpt:

```text
× lets the user write the next Message during a Reply, and send it once it ends 15002ms
Tests  1 failed | 7 skipped (8)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).toHaveValue(Next question)
Expected the element to have value:
```

## C6-focus

- Bug: composer/Composer.tsx: Send `disabled` when blank (instead of `aria-disabled`)
- Red test: "keeps focus on the button when Send turns into Stop"
- Failure excerpt:

```text
× keeps focus on the button when Send turns into Stop 15008ms
Tests  1 failed | 7 skipped (8)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).toHaveFocus()
Expected element with focus:
```

## C7-archived

- Bug: composer/Composer.tsx: removed `disabled={archived}` from `Field.Root`
- Red test: "can't be written to in an Archived Conversation, and says why"
- Failure excerpt:

```text
× can't be written to in an Archived Conversation, and says why 15027ms
Tests  1 failed | 7 skipped (8)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).toBeDisabled()
Received element is not disabled:
```

## C8-provider

- Bug: composer/Composer.tsx: read a default instead of `useComposer()`
- Red test: "fails loudly without a provider"
- Failure excerpt:

```text
× fails loudly without a provider 179ms
Tests  1 failed | 7 skipped (8)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: promise resolved "{ …(14) }" instead of rejecting
- Expected
```

## M1-clobber-prefix

- Bug: components/markdown/Markdown.tsx: removed `clobberPrefix`
- Red test: "links each text's footnotes to its own notes, when several are shown"
- Failure excerpt:

```text
× links each text's footnotes to its own notes, when several are shown 160ms
Tests  1 failed | 19 skipped (20)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected '\nFirst note. ↩\n' to contain 'Second note.'
- Expected
```

## M2-footnote-label

- Bug: components/markdown/Markdown.tsx: removed the `footnote-label` rehype plugin
- Red test: "links each text's footnotes to its own notes, when several are shown"
- Failure excerpt:

```text
× links each text's footnotes to its own notes, when several are shown 161ms
Tests  1 failed | 19 skipped (20)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected 5 to be 6 // Object.is equality
- Expected
```

## T9-exhaustive-switch (compile time)

- Bug: added a second Part kind (`toolCall`) to `partSchema` in `packages/use-cases/chat/conversation.ts`.
- Red check: `pnpm --filter @nanite/widgets check:types`, exit 1:

```text
../use-cases/chat/chatReducer.ts(24,12): error TS1360: Type '"toolCall"' does not satisfy the expected type 'never'.
../use-cases/chat/conversation.ts(9,7): error TS2741: Property 'toolCall' is missing in type '{ text: true; }' but required in type 'Readonly<Record<"text" | "toolCall", true>>'.
transcript/Transcript.tsx(28,17): error TS1360: Type '"toolCall"' does not satisfy the expected type 'never'.
```

## Restoration

After the runs, `cmp` against the backups of `Transcript.tsx`, `Composer.tsx`, `Markdown.tsx` and `conversation.ts` matched, and `git diff --stat packages/use-cases` is empty.

# Review round 1: tests seen red

Same harness, same restore-in-`finally`.

## R1-T-remount

- Bug: transcript/Transcript.tsx: `key={message.id}` (no remount on settle)
- Red test: "keeps a Reply in progress out of the announcements until it settles"
- Failure excerpt:

```text
× keeps a Reply in progress out of the announcements until it settles 175ms
Tests  1 failed | 9 skipped (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected true to be false // Object.is equality
- Expected
```

## R1-C-dblclick-both-guards

- Bug: composer/Composer.tsx: Stop guard condition replaced by `false` (no `detail` or time guard)
- Red test: "doesn't Stop the Reply when the user double-clicks Send"
- Failure excerpt:

```text
× doesn't Stop the Reply when the user double-clicks Send 15003ms
Tests  1 failed | 11 skipped (12)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
VitestBrowserElementError: Cannot find element with locator: page.getByRole('button', { name: 'Stop' })
Caused by: Error: Matcher did not succeed in time.
```

## R1-C-time-guard

- Bug: composer/Composer.tsx: removed the time-window check (kept `detail > 1`)
- Red test: "ignores a quick second click on Send, then Stops on a later click"
- Failure excerpt:

```text
× ignores a quick second click on Send, then Stops on a later click 280ms
Tests  1 failed | 11 skipped (12)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ [ 'send', 'Hi' ], [ 'stop' ] ] to strictly equal [ [ 'send', 'Hi' ] ]
- Expected
```

## R1-C-guard-expires

- Bug: composer/Composer.tsx: guard window never expires (`< Infinity`)
- Red test: "ignores a quick second click on Send, then Stops on a later click"
- Failure excerpt:

```text
× ignores a quick second click on Send, then Stops on a later click 704ms
Tests  1 failed | 11 skipped (12)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ [ 'send', 'Hi' ] ] to strictly equal [ [ 'send', 'Hi' ], [ 'stop' ] ]
- Expected
```

## R1-C-mount-not-a-turn

- Bug: composer/Composer.tsx: guard starts on mount in `replying` too
- Red test: "offers Stop instead of Send while the Assistant is replying"
- Failure excerpt:

```text
× offers Stop instead of Send while the Assistant is replying 222ms
Tests  1 failed | 11 skipped (12)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [] to strictly equal [ [ 'stop' ] ]
- Expected
```

## R1-C-refused-send

- Bug: composer/Composer.tsx: clears the draft whatever `send` returns
- Red test: "keeps the text when the parent refuses the Message"
- Failure excerpt:

```text
× keeps the text when the parent refuses the Message 15008ms
Tests  1 failed | 11 skipped (12)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: expect(element).toHaveValue(Hello)
Expected the element to have value:
```

## R1-C-ime-iscomposing

- Bug: composer/Composer.tsx: removed the `isComposing` check
- Red test: "doesn't send on the Enter that picks a character in an input method"
- Failure excerpt:

```text
× doesn't send on the Enter that picks a character in an input method 169ms
Tests  1 failed | 11 skipped (12)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ [ 'send', 'にほん' ] ] to strictly equal []
- Expected
```

## R1-C-ime-keycode-229

- Bug: composer/Composer.tsx: removed the `keyCode === 229` check
- Red test: "doesn't send on the Enter that picks a character in an input method"
- Failure excerpt:

```text
× doesn't send on the Enter that picks a character in an input method 186ms
Tests  1 failed | 11 skipped (12)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ [ 'send', 'にほん' ] ] to strictly equal []
- Expected
```

Note: the dblClick test alone cannot tell the `detail > 1` guard from the time guard (a double-click's second click lands inside the window too), so it was seen red with both removed; the time guard is isolated by R1-C-time-guard.

## Re-run after the lint refactor

Lint asked for `stopGuardMs` to move out of `Composer.tsx` (now `composer/stopGuard.ts`), for `229` to be a named constant (`composingKeyCode`), and for the stateful fake to move to `composer/FakeComposerParent.tsx`. After that, R1-C-dblclick-both-guards, R1-C-time-guard and R1-C-ime-keycode-229 were run again and went red with the same failures.

## Restoration (round 1)

`cmp` against backups of `Transcript.tsx` and `Composer.tsx` matched after the runs.
