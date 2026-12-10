# Step 6: the app (`apps/web`)

## Files changed

- `apps/web/src/state/useConversationsState.ts` (new): `ChatState` via `chatReducer`, one
  `AbortController` per replying Conversation; `conversation(id)`, `send(id, text) → boolean`,
  `stop(id)`, `archive(id)` (Stops first), `unarchive(id)`; aborts every Reply on unmount.
- `apps/web/src/state/ConversationsStateProvider.tsx`, `conversationsStoreContext.ts` (new): the
  store above the routes, next to `NotesStateProvider`, reached by screens only.
- `apps/web/src/screens/assistant/AssistantScreen.tsx` (new): `<h1>Assistant</h1>` and
  `<Chat key="assistant" />` with the `assistant` Conversation's `ChatContract`, in a bounded-height
  box.
- `apps/web/src/routes.tsx`: `/assistant`. `apps/web/src/shell/Shell.tsx`: the "Assistant" link;
  the Shell is a viewport-tall flex column so a screen can fill the rest of the window.
- `apps/web/src/App.tsx`: `AppAdapters.assistant`; `ConversationsStateProvider`.
  `apps/web/src/main.tsx`: `createScriptedAssistant(echoScript)`.
- `apps/web/test/renderApp.tsx`: `assistant` (default replies "Hello from the Assistant." at once)
  and `ids` options; exports `defaultReplyText`.
- `apps/web/test/assistantFakes.ts` (new, test support): a gated Assistant, a recording Assistant,
  `pastStopGuardMs`.
- `apps/web/test/talking-to-the-assistant.test.tsx` (new, 6 tests),
  `apps/web/test/navigation.test.tsx` (+2 tests).
- `.scratch/chat/PLAN.md` (gitignored): Status → implemented, deviations summary at the top,
  "Step 6 deviations and decisions".
- Evidence: `.verification/feat-chat/record.mjs`, `flow.webm`, `01`–`08` PNGs,
  `MANUAL_TEST_STEPS.md`; this folder.

Test counts: app-web 25 → 33 (7 files). Other packages untouched.

## Claims and evidence

| Claim                                                                                                                    | Evidence                                                                   |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Send (Enter or button) shows the User's Message, streams the Reply with "Assistant is replying…" and Stop, then finishes | `red-tests.md` R1; `02-markdown-streaming.png`, `03-markdown-finished.png` |
| Stop mid-Reply shows "Stopped" and keeps the text                                                                        | `red-tests.md` R2; `04-stopped.png`                                        |
| A failed Reply shows the domain's alert, keeps partial text, and the User can send again                                 | `red-tests.md` R3                                                          |
| The Assistant port receives the whole Conversation ending with the new Message                                           | `red-tests.md` R4                                                          |
| A send whose ID/clock adapter throws returns `false`: text stays in the Composer, nothing reaches the Assistant          | `red-tests.md` R5                                                          |
| Chat has a bounded height: Composer and heading stay in view, the Reply is followed, in a long Conversation              | `red-tests.md` R6, R6b; `04-stopped.png`                                   |
| Navigation link, `aria-current`, URL `/assistant`                                                                        | `red-tests.md` R7; `01-assistant-empty.png`                                |
| The Conversation survives leaving for Notes, and a Reply in progress finishes meanwhile                                  | `red-tests.md` R8; `05-on-notes.png`, `06-conversation-kept.png`           |
| Other screens look the same after the Shell layout change                                                                | `shell-layout-compare.md`                                                  |
| Suites are stable                                                                                                        | `repeat-runs.log` (app-web, 5 runs, 33/33 each)                            |
| Format, lint, types and all tests pass                                                                                   | `code-check.log`                                                           |

## Deviations

Recorded in the plan under "Step 6 deviations and decisions". In short: state folds into a ref then
React state (sync snapshot); `send` detects a port failure synchronously; the Shell became a
viewport-tall flex column (other screens unchanged); `renderApp` also takes `ids`.

Biome lints `.verification/`: `record.mjs` has a `biome-ignore` for
`noUndeclaredDependencies` on its `playwright` import (it runs from `apps/web`, which depends on
playwright, per RECORDING.md) and names its Stop-guard wait as a constant. The recording was made
again with that final script and every screenshot re-read.

## Review round 1

| Item | Change                                                                                                                                                                        | Evidence                                                        |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| S1   | `chat-scrolling.test.tsx`: the `await`-in-loop is a recursive helper; `code-check` prints no info or warning                                                                  | `red-tests.md` S1; `repeat-runs.log` (3 runs); `code-check.log` |
| S2   | `MANUAL_TEST_STEPS.md`: echo timing stated (40 ms/word), "long Message" defined (150 words, ~6 s), step 15 waits ~8 s; steps re-read against the UI; new short-window step 16 | `MANUAL_TEST_STEPS.md`                                          |
| N2   | Comment in `send`: its refusals must match `sendMessage`'s                                                                                                                    | `apps/web/src/state/useConversationsState.ts`                   |
| N3   | Chat box `minHeight="20rem"`: at 800x300 the page scrolls and the Messages keep a usable height                                                                               | `07-short-window.png`, `08-short-window-full-page.png` (read)   |
| N4   | No horizontal padding on the Assistant screen, like the other screens; Chat's layout holds                                                                                    | `01`–`06` re-recorded and read                                  |
| N5   | Plan follow-ups: one shared page-heading style; smaller, lower-level Markdown headings in Messages                                                                            | `.scratch/chat/PLAN.md`                                         |

`record.mjs` gained the 800x300 check (separate page, not in the video). The whole recording was
made again with the final UI; all 8 PNGs re-read.

## Review round 2

- The Assistant screen has `paddingInline="4"` again (x=16, lined up with the nav links); without it
  Chat touched both window edges. Shell and other screens unchanged. Plan follow-up added: screens
  disagree on horizontal padding (Notes/Home/About at x=0, nav and Assistant at x=16); pick one in
  the Shell.
- `record.mjs` now sends `A long one: word1 … word150`, and `MANUAL_TEST_STEPS.md` defines the long
  Message as exactly that text (with a console snippet to copy it), so step 9 matches
  `04-stopped.png`.
- App suite 33/33; recording made again (`flow.webm`, `01`–`08`), every PNG re-read: padding at x=16
  on every Assistant shot, Notes unchanged at x=0, 800x300 page still scrolls.

## Unverified

- The synchronous same-tick send guard (`controllers.has(id)`): unreachable through the UI;
  reasoning only.
- Turning an unexpected `sendMessage` throw after `replyStarted` into `replyFailed`: no adapter
  can cause it; reasoning only.
- `archive(id)` Stopping a Reply first, and `unarchive(id)`: no UI calls them (Q26); untested in
  the app (the domain parts are tested in `use-cases`).
- Aborting every Reply when the provider unmounts: not tested.
- N3's minimum height has no test (screenshot only).
- Manual steps 2, 6–8, 10–12, 15, 17 in `MANUAL_TEST_STEPS.md` were not run by hand in this step;
  the behaviours they check are covered by widget/component/feature tests from steps 3–5, except
  the reload (step 17, by design of in-memory state).
