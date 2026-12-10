# Step 6: tests seen red

Each bug was applied to a backup-protected file, the named test run alone
(`pnpm vitest run <file> -t <name>` in `apps/web`), the file restored from the backup and its
checksum compared with the one taken before the bug ("restored (checksum matches)" for every row).
R1–R5 were run again after the `drain` refactor for lint, against the final code; same results.
R8's first attempt failed for the wrong reason (`useEffect` not imported → ReferenceError) and was
redone with the import added; the result below is the redo.

| #   | Behaviour                                                 | Deliberate bug                                                                                 | Test that went red                                                                              | Failure excerpt                                                                              |
| --- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| R1  | Events fold into state (streamed Reply shows)             | `useConversationsState.ts` `drain`: skip folding `textDelta` events                            | talking-to-the-assistant: "sends a Message with Enter, and sees the Reply stream in and finish" | `toMatchTextContent()` expected `It is`, received `Assistant▍`                               |
| R2  | Stop aborts the Reply                                     | `stop`: `controllers.get(id)` without `.abort()`                                               | "Stops a Reply part way, keeping what it said"                                                  | `Cannot find element … getByRole('article', { name: 'Assistant' }).getByText('Stopped')`     |
| R3  | A finished/failed Reply frees the Conversation for a send | `run`'s `finally`: delete the controller only if none is stored (never)                        | "says when a Reply fails, and lets the User send again"                                         | `Cannot find element … getByRole('article', { name: 'Assistant' }).nth(1)`                   |
| R4  | The Assistant gets the whole Conversation                 | `send`: pass `conversation.messages.slice(-1)` to `sendMessage`                                | "gives the Assistant the whole Conversation, ending with the new Message"                       | `expected [ { id: 'note-2', …(4) }, …(1) ] to match object [ { role: 'user', …(1) }, …(2) ]` |
| R5  | A send that fails before any event keeps the text         | `send`: `if (failed() && false)` (always reports accepted)                                     | "keeps the User's text in the Composer when the Message cannot be sent"                         | `toHaveValue(Keep me)`: received empty                                                       |
| R6  | Bounded height: Shell                                     | `Shell.tsx`: root `<Flex direction="column">` without `minHeight="100dvh"`                     | "keeps the Composer in view and follows the Reply when the Conversation outgrows the window"    | `toBeInViewport()`: `Received element is not in viewport (actual ratio: 0.000)`              |
| R6b | Bounded height: screen                                    | `AssistantScreen.tsx`: the Chat box not absolutely positioned (`<Box paddingBottom="4">`)      | same                                                                                            | same                                                                                         |
| R7  | Navigation link                                           | `Shell.tsx`: remove `{ href: "/assistant", label: "Assistant" }` from `LINKS`                  | navigation: "takes the user to the Assistant and marks it as the current page"                  | `locator.click: Timeout … getByRole('link', { name: 'Assistant' })`                          |
| R8  | Leaving the screen neither loses nor Stops the Reply      | `AssistantScreen.tsx`: `useEffect(() => () => stop(conversationId), [stop])` (Stop on unmount) | navigation: "keeps the Conversation, and lets its Reply finish, while the user visits Notes"    | `toMatchTextContent()` expected `It is 4.`, received `AssistantIt isStopped`                 |

Restoration: after all runs, `git status` shows only the intended changes, and the full app suite
passes (see `repeat-runs.log`, `code-check.log`).

Not seen red (no path from the edge reaches them; reasoning only):

- The synchronous same-tick guard (`controllers.has(id)`): the Composer clears its draft and React
  re-renders between two key or click events, so two sends in one tick cannot be produced through
  the UI.
- Turning an unexpected throw from `sendMessage` mid-stream into `replyFailed`: `sendMessage`
  catches every adapter failure itself, so no fake adapter can make it throw after `replyStarted`.
- `archive(id)` Stopping a Reply first: no UI calls it (Q26).
- Aborting every Reply on unmount.

## Review round 1

| #   | Behaviour                                                              | Deliberate bug                                                                                                                          | Test that went red                                                                                      | Failure excerpt                                                                                 |
| --- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| S1  | Small upward scrolls stop following (test loop rewritten as recursion) | `packages/features/chat/useStickToBottom.ts`: near-the-bottom check before the direction check (step 5's round-0 order, as R1-S1 there) | `chat-scrolling.test.tsx`: "stays where the User scrolls up to in small steps while a Reply streams in" | `expect(element).not.toBeInViewport()`: `Received element is in viewport (actual ratio: 1.000)` |

Restored from backup; checksum matched and `git diff` on the file is empty.

N3 (`minHeight="20rem"`) is checked by screenshot only (`07-short-window.png`,
`08-short-window-full-page.png`), not by a test.
