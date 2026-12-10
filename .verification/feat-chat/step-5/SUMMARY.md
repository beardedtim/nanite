# Step 5: Chat feature

## Files changed

- `packages/features/chat/ChatContext.ts` (new): `ChatContract { messages, status, lifecycle, send(text) → boolean, stop() }`, `ChatContext` (no default), `useChat` (throws without a provider).
- `packages/features/chat/Chat.tsx` (new): composes Transcript and Composer, provides their contracts from its own. Transcript scrolls, Composer stays below. Empty states.
- `packages/features/chat/useStickToBottom.ts` (new, private hook): follows new content to the bottom unless the User scrolled up.
- `packages/features/chat/chat.test.tsx` (new, 13 tests), `packages/features/chat/chat-scrolling.test.tsx` (new, 7 tests), `packages/features/chat/testChat.tsx` (new, test support: fake parent recording calls).
- `packages/features/index.ts`: exports `Chat`, `ChatContract`, `ChatContext`, `useChat`.
- `.scratch/chat/PLAN.md` (gitignored): "Step 5 deviations and decisions" under Open questions.

Test counts: features 40 → 58 (round 0) → 60 (review round 1).

## Claims and evidence

| Claim                                                                                                                                                                               | Evidence                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Shows each state: empty (active and Archived), Messages by author, replying status + Stop, Stopped, failed alert, Archived disabled with note (and no Stop even while a Reply ends) | `red-tests.md` E1, E2, M1, S1, C1, C2, C3                                                                             |
| Calls the contract: `send` with the exact text, `stop`; the draft is kept when `send` returns `false`; no provider throws                                                           | `red-tests.md` P1–P4                                                                                                  |
| The Transcript scrolls and the Composer stays in view; opens at the newest Message                                                                                                  | `red-tests.md` L1, F1                                                                                                 |
| Follows a streaming Reply; stops when the User scrolls up; resumes when they scroll back down; an accepted send jumps to the bottom                                                 | `red-tests.md` F1–F5                                                                                                  |
| A race in the first auto-scroll version (a late scroll event read as the User scrolling up) is fixed and has a deterministic test                                                   | `red-tests.md` F2 and its closing note                                                                                |
| Suites are stable                                                                                                                                                                   | `repeat-runs.log` (features, 5 runs, then 3 more after lint fixes; 58/58 each)                                        |
| It looks right with a sample Conversation                                                                                                                                           | `chat-replying.png`, `chat-empty.png`, `chat-failed-archived.png` (temporary vitest browser test, removed; looked at) |
| Format, lint, types and all tests pass                                                                                                                                              | `code-check.log`                                                                                                      |

## Deviations and decisions

Recorded in the plan under "Step 5 deviations and decisions". In short:

- `send` returns `boolean` and is passed through (step 4 N4). An accepted send also scrolls to the bottom.
- Composer state: Archived wins over replying, so an Archived Conversation never shows Stop.
- An empty Archived Conversation says "This Conversation has no Messages." instead of inviting a question.
- Chat fills its parent's height; step 6's screen must give it a bounded height.
- Auto-scroll only stops on a User scroll upwards away from the bottom (see the race above).

## Review round 1 (REVIEW-1.md)

| Item | Change                                                                                                                                                                                                                    | Evidence                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| S1   | `useStickToBottom` checks direction first: any upward scroll by the User stops following; only a move down (or the hook's own scroll) ending within 32 px resumes it. New test: 12 scrolls of 10 px while the Reply grows | `red-tests.md` R1-S1 (red on round-0 code), R1-F2, R1-F3, R1-F4; `repeat-runs.log` (race test 5/5, suite 3x 60/60) |
| S2   | Scroll area is `role="group"` named "Messages", `tabIndex={0}`, with a 2px blue focus outline. New test: Tab reaches it by role and name, PageUp scrolls it, and the Reply then does not pull it back                     | `red-tests.md` R1-S2-*; `chat-keyboard-focus.png` (ring visible, scrolled up mid-Reply)                            |
| N1   | Plan: a parent must key `<Chat />` by Conversation ID when it swaps Conversations; step 6 will                                                                                                                            | `.scratch/chat/PLAN.md`, Step 5 entry                                                                              |

## Seen in the screenshots

- The streaming cursor sits on its own line under the Reply (known since step 4; cosmetic).
- Archived Send looks the same as Send with blank text (both greyed); the note under the textbox explains it.

## Unverified

- Auto-scroll with real wheel or touch scrolling: tests scroll with `scrollIntoView`, not a wheel gesture.
- Auto-scroll feel during a fast real stream (no recording in the real app; the screen is step 6).
- Keyboard access in WebKit/Firefox: tests run in Chromium only; `tabindex="0"` is asserted, which is what those browsers need.
- The focus outline is checked by screenshot only (`chat-keyboard-focus.png`), not by a test.
