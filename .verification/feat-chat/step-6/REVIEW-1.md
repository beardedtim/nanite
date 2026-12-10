# Step 6 review, round 1

VERDICT: CHANGES REQUESTED

Two cheap should-fixes, both about evidence and hygiene rather than the code: `pnpm code-check`
still prints a Biome info, and one manual test step expects the wrong result. The provider, the
screen, the routing and the tests are sound. I found no correctness bug in the app wiring.

## What I ran

- `timeout 300 pnpm code-check` (unpiped, from the repo root): **exit 0**. Prettier is clean, types
  are clean, and every suite passes (use-cases 119, components 34, adapters 65, widgets 39,
  features 60, app-web 33). It prints `Found 1 info.` (see S1).
- The `apps/web` suite, 3 times in a row with `timeout 180 pnpm vitest run`: 33/33 each time.
- Probes, run in a scratch copy of the repo and never at the same time as repo tests:
  - I replaced `controllers.has(id) ||` with `false ||` in `useConversationsState.ts`. All 33 app
    tests still pass, which confirms SUMMARY's "Unverified" entry: the same-tick guard is untested.
  - Shell layout: I ran a dev server on port 5199 and used Playwright at 1280x720. I took
    full-page screenshots of an open note with a 40-line body, and of Not found, once with the new
    `Shell.tsx` and once with `HEAD`'s. The note editor's page height is 1755 px in both. The only
    pixel difference below the nav is a 4x4 px patch at the bottom-right edge, the same in both
    crops (scrollbar or caret). Not found is identical. `/assistant` is exactly the viewport height
    (720/720, and 300/300 at 800x300), so the page does not scroll. The server was killed by PID and
    the port is free.
- I read all 6 PNGs and `MANUAL_TEST_STEPS.md`, and checked them against the real copy and the echo
  timing (`echoWaitMs = 40`).

## Plan notes for step 6: all honoured

| Note                                                                                                                                           | Where                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Clock/ID throw: `sendMessage` throws before any event; handle it, e.g. keep the Composer text                                                  | `useConversationsState.ts:161-175`; tested ("keeps the User's text in the Composer…"), seen red (R5)         |
| Same-tick double send: guard synchronously, e.g. while a controller exists                                                                     | `useConversationsState.ts:153`; untested, and unreachable from the UI (see N1)                               |
| Chat needs a bounded height (flex column under the `<h1>`)                                                                                     | `Shell.tsx:46-54`, `AssistantScreen.tsx:32-43`; tested by the "outgrows the window" test, seen red (R6, R6b) |
| N1: key `<Chat />` by Conversation ID                                                                                                          | `AssistantScreen.tsx:40`                                                                                     |
| Deviations list (ref + state, `send → boolean`, mid-stream throw → `replyFailed`, archive Stops first, unmount aborts, `renderApp` `ids`)      | All present and as described                                                                                 |
| App section: `AppAdapters.assistant`, `main.tsx` echo, provider beside `NotesStateProvider`, `/assistant` route, nav link, both app test files | All present                                                                                                  |

## Provider: the points I was asked to check

- **Same-tick double send.** `controllers.set` runs synchronously inside `send`, before it
  returns, so a second `send` in the same tick sees the controller and is refused. Correct.
- **AbortController lifecycle.** Every accepted send runs through `run`, whose `finally`
  (`:140-144`) deletes the controller on every ending: finish, Stop, failure, cut-off, and a throw
  from the generator. The identity check (`=== controller`) means a late `finally` cannot delete a
  newer controller. When a send fails before it starts, no controller is ever stored (`:172-176`).
  Can a stale controller block later sends? Only for the few microtasks between folding the end
  event and `drain` seeing `done`. No user input can arrive inside a microtask gap, so no.
- **Ref + state mirroring.** `fold` runs the reducer on the ref, then calls
  `setState(current.current)` with a value, not an updater. StrictMode double-invokes updaters and
  initialisers, but none of them does the folding, so nothing is applied twice and no event is
  lost. `send` reads the ref, so its view is never stale. `main.tsx` and `renderApp` both use
  StrictMode. Its mount-time effect double-run calls the unmount cleanup once before any send, so
  it aborts nothing. The `useState(() => new Map())` controllers map survives that remount. This is
  correct, and the comment at `:205-206` says so.
- **Detecting a clock or ID throw.** Wrapping the ports is sound, and it is the only synchronous
  option. Catching the first `next()` would not be enough: a rejected promise can only be seen
  asynchronously, but `send` must return `false` synchronously or the Composer clears the draft.
  The wrapper relies on two facts. An async generator runs its body up to the first `yield` inside
  `next()`. And `sendMessage` calls every port before its first `yield` and has no `await` before
  them; this is documented in `sendMessage`'s JSDoc ("Throws, before yielding anything…"). If
  `sendMessage` ever awaits before reading the ports, R5's test goes red, so the coupling is
  guarded. The only other way would be an async `ChatContract.send`, a much larger change. I
  would keep it.
- **Mid-stream throw → `replyFailed`.** This is correct when `replyStarted` has been seen. Before
  that, nothing is folded, as planned. It cannot be reached through any adapter today
  (`sendMessage` catches every adapter failure), so it is untested. SUMMARY says so.
- **Archive and unmount.** `archive` aborts first, then folds `conversationArchived`. The reducer
  still applies the `replyStopped` that follows. Unmount aborts every controller. Neither has a
  test, which SUMMARY lists under "Unverified".

## Architecture

- The screen provides only `ChatContext`. The app never provides a widget context. Adapters
  appear only in `main.tsx`, `App.tsx` (as types) and `renderApp.tsx`. The router is imported only
  by routes, the shell and screens. `conversationsStoreContext.ts` follows
  `notesStoreContext.ts`: no default value, and its accessor throws. OK.

## Findings

### should-fix

**S1. `pnpm code-check` prints a Biome info.**
`packages/features/chat/chat-scrolling.test.tsx:131` triggers
`lint/performance/noAwaitInLoops`, and `check:lint` prints the diagnostic plus `Found 1 info.`
(it is also in `step-6/code-check.log:30` and in step 5's logs). Exit is 0 because
`--error-on-warnings` does not cover infos. But `.docs/CODING_WORKFLOW.md` says code-check
"does not print any warnings, errors, etc.", so this breaks the rule. The file was committed in
step 5, not changed in step 6, but every step's "code-check clean" claim now rests on it.

- Failure scenario: anyone checking for "no diagnostics" (a reviewer or a CI grep) sees the
  output as not clean.
- Fix: the awaits must run in sequence (each scroll step has to settle before the next). Either
  add `// biome-ignore lint/performance/noAwaitInLoops: each scroll step must settle before the next`
  on that line, or rewrite the loop as a recursive helper, as `drain` does.

**S2. `MANUAL_TEST_STEPS.md` step 15 expects a result that won't happen.**
Step 15 says: send "a long Message", leave for Notes, "wait two seconds", come back, and the Reply
"is finished". The only long Message the steps define is step 9's, about 150 words. The echo
waits 40 ms per word (`echoWaitMs`), so it takes about 6 seconds. A tester who follows the steps
literally returns after 2 s to a Reply that is still streaming and records a failure, even though
the app is right.

- Fix: name the length and the wait, for example "a Message of about 50 words (2 s to echo); wait
  5 seconds". Or tell the tester to wait about 7 s for a 150-word Message.

### nit

**N1. The same-tick send guard is untested.** The probe confirms that removing it fails nothing.
I agree it is unreachable through the UI. Between two input events, the `messageSent` and
`replyStarted` microtasks have already run, and the discrete-event render has already cleared the
draft. TESTING.md allows app tests only through `renderApp`. The plan asked for the guard, and
SUMMARY flags it honestly. No action needed beyond what SUMMARY says.

**N2. `send` repeats `sendMessage`'s refusal rules** (`useConversationsState.ts:152-159`). This is
needed: if `sendMessage` refused on its own, `first` would resolve `done` and `send` would still
return `true`, clearing the draft with nothing sent. Today the two sets of rules match (`trim()` ===
zod `.trim().min(1)`). A one-line comment saying they must stay in step would stop them drifting
apart.

**N3. The Messages area collapses in a very short window.** At 800x300, the Chat box gets about
20 px between the heading and the Composer. The page itself never scrolls, so the empty-state text
is clipped and Messages are barely readable. This screenshot is mine, from the scratch copy, and
was not kept. A `minHeight` on the screen's Chat box (e.g. `12rem`) would let the page scroll
instead. This is cosmetic, and only below about 400 px of height (landscape phones).

**N4. Horizontal padding differs between screens.** `AssistantScreen` adds `paddingInline="4"`, so
its heading lines up with the nav at x=16 (`01-assistant-empty.png`). Notes, Home, About and Not
found have no padding, so their headings sit at x=0 (`05-on-notes.png`). The Assistant is arguably
the right one. An app-wide page-padding pass belongs outside this step.

**N5. The `<h1>Assistant</h1>` renders at body size.** This is the coordinator's question.

- It is consistent: Home, About, Not found and Notes all render a bare `<h1>`, and Chakra's
  preflight resets `h1` to the inherited size, so every screen heading is body size (compare
  `01-assistant-empty.png` with `05-on-notes.png`). The plan records it on purpose ("unstyled,
  like every other screen's heading").
- It only looks worse on the Assistant screen because Markdown `#` headings inside Messages are
  styled `2xl` (`packages/components/markdown/Markdown.tsx:18`). In `02`/`03`, "Shopping list" is
  much larger than the page title.
- Those headings are also real `<h1>` elements, so the page has several `h1`s of equal level, and
  a screen-reader heading list puts Message content beside the page title.
- Recommendation: do not restyle only the Assistant's `h1`; that would make it inconsistent with
  the other screens. As a follow-up, give every screen's heading one style (a shared page-heading
  component or a Shell style). Separately, in the Markdown component, shift Message headings down
  (for example, `#` renders as `h3`) or shrink them. Neither belongs in step 6.

**N6. New app test names say "the user"** (`navigation.test.tsx:38,56`). The glossary term is
"User", and the chat tests use it. The file's older tests also say "user", so this follows local
style. Trivial.

## Tests

- They are named for what the User does, fake only the Assistant, IDs and URL, and assert by
  role and name, text content, `aria-current` and URL. There are no spies, mocks or test IDs.
- They cover:
  - send, stream (mid-stream text, status, Stop visible, draft cleared) and finish;
  - Stop mid-Reply, keeping the text and showing "Stopped";
  - failure (domain alert, partial text kept, raw error hidden), then a successful resend;
  - the port receiving the whole Conversation (checked on the second send);
  - a port failure keeping the draft, with nothing reaching the Assistant;
  - bounded height and following;
  - the nav link and `aria-current`;
  - the Conversation, and a Reply in progress, surviving a visit to Notes.
- R1–R8 in `red-tests.md` are plausible bugs, each with a matching failure message.
- No flakiness: 3/3 runs here, and 5/5 in `repeat-runs.log`.

## Manual steps and screenshots

- Apart from step 15 (S2), `MANUAL_TEST_STEPS.md` is complete and matches the real copy:
  - "Ask the Assistant anything.", "Message", Send/Stop, "Assistant is replying…" and "Stopped";
  - the bold, underlined current nav link;
  - the greyed Send when the box is empty;
  - the cursor on its own line during streaming.
- Setup assumes `feat/chat` holds this work, which is true once it is committed.
- The 6 PNGs match the steps they are cited for:
  - `01`: empty state;
  - `02`: streaming, with list items mid-way, ▍, the status and Stop;
  - `03`: finished, matching the User's Markdown;
  - `04`: Stopped, with earlier Messages scrolled under the heading and the Composer in view;
  - `05`: Notes, unchanged, with the nav showing Assistant;
  - `06`: identical to `04` and scrolled to the newest Message (Send is greyed in `06` and lighter
    in `04`, probably a hover state).
- `shell-layout-compare.md` holds for `/`, `/notes` and Not found. It did not cover an open note,
  but my probe above shows the Notes editor is unchanged too.
