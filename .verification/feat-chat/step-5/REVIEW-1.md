# Step 5 review, round 1: Chat feature

VERDICT: CHANGES REQUESTED

## What I ran

- `timeout 300 pnpm code-check`: exit 0 (fmt, lint with `--error-on-warnings`, types, all tests).
- Features suite 3 times, one after another: 58/58 each run.
- Red-test spot checks in a scratch copy, run one at a time, with the repo suite idle:
  - C2 (`replying` checked before `archived`): "offers no Stop once archived…" red (`toBeDisabled`).
  - P2 (always return `true` to the Composer): "keeps the User's text…" red (`toHaveValue(Hello)`).
  - F2 (naive check: any scroll away from the bottom stops following): "follows a Reply as it
    streams in" red 3 out of 3 runs.
  - All three match `red-tests.md`.
- Two probe tests in the scratch copy (deleted afterwards), described in S1 and S2.
- Looked at all 3 screenshots.

## should-fix

### S1. A slow scroll up during a Reply is undone, so trackpad and arrow-key users cannot leave the bottom

`packages/features/chat/useStickToBottom.ts:41-45`. The "near the bottom" check runs before the
direction check. Any upward scroll that ends within 32 px of the bottom sets `atBottom = true`.
The next ResizeObserver callback, which comes with the next delta, then calls `toBottom`. A
trackpad gesture moves a few px per frame. Arrow-key and PageUp scrolling in Chromium is animated,
and its first frames move less than 32 px; `toBottom` setting `scrollTop` also cancels the
animation. While a Reply streams in, these Users are pulled back to the bottom every frame and
cannot scroll up to read. A wheel notch moves about 100 px in one event, which is why the
`scrollIntoView` tests pass.

Probe, which failed: render a replying Chat, then 12 times scroll `scrollTop -= 10`, wait two
frames, rerender with one more paragraph, and wait two frames. Distance from the bottom at the end:
**0 px**. Expected about 120 px.

Fix: check the direction first, and treat any real upward move as leaving. Keep the clamp case,
where content shrinks and the browser lowers `scrollTop` while it stays at the bottom:

```ts
const distance = element.scrollHeight - top - element.clientHeight;
if (top < lastTop.current && distance > 1) {
  atBottom.current = false;
} else if (distance <= nearBottomPx) {
  atBottom.current = true;
}
```

This keeps the F2 race fix: the hook's own late scroll event has `top >= lastTop`. Add a test that
scrolls up in small steps while the Reply grows, like the probe above. The current tests only make
jumps larger than 32 px, so they would not catch this regression.

### S2. The scroll area depends on a Chromium-only rule for keyboard access

`packages/features/chat/Chat.tsx:65-72`. The scroller has no `tabIndex`. Probe in Chromium: the
first Tab lands on the scroller (`tabIndex` reads `-1`; this is Chromium's "keyboard-focusable
scrollers"), and PageUp scrolls it. So it works in Chromium. WebKit/Safari does not make
scrollers focusable. In a Conversation with no links, a keyboard User there cannot scroll back
through the history (WCAG 2.1.1). SUMMARY lists this as unverified. Even in Chromium, the focused
scroller is an unnamed generic element.

Fix: give the scroller `tabIndex={0}`, plus a role and a name that do not repeat the log's
"Conversation", e.g. `role="group" aria-label="Messages"`. Or, better, let the log itself scroll,
so the focusable element is the named `log` and nothing is announced twice. That needs the
Transcript to accept a scroll container. Note that a generic `<div>` cannot take `aria-label`, so
a name needs a role. Add a test that tabs to the area by role and name and scrolls it with the
keyboard. With S1 fixed, PageUp/ArrowUp during a Reply also stops the following.

## nit

### N1. `atBottom` carries over if the parent swaps the Conversation

`packages/features/chat/useStickToBottom.ts:23`. Chat "doesn't know which Conversation it is". If
a parent passes a different Conversation's Messages to the same `<Chat />` while the User is
scrolled up, the new Conversation opens wherever the scroll position lands, not at its newest
Message. Step 6 always shows `assistant`, so nothing fails today. Either record in the plan that a
parent must `key` Chat by Conversation ID, or reset on a `messages[0]?.id` change.

### N2. Empty-state placement

`chat-empty.png`: "Ask the Assistant anything." sits near the top, with the Composer at mid-height,
because the test parent is 400 px tall inside a 640 px viewport. That is fine for a test. Step 6's
bounded-height screen will decide the real look. No action needed.

## Judged and fine

- **Architecture.** `ChatContext.ts` and `testChat.tsx` import `@nanite/use-cases` with
  `import type` only, and `@nanite/use-cases` is a devDependency. Chat imports widgets (allowed)
  and no other feature. It provides only `TranscriptContext` and `ComposerContext`, built from
  `useChat()`. Contract names, no default, and the throwing accessor all match
  ARCHITECTURE.md. `index.ts` exports only `Chat`, `ChatContract`, `ChatContext` and `useChat`.
  `useStickToBottom` stays private. `testChat.tsx` is test-only and not exported, the same as the
  `notes/testNotes.tsx` precedent.
- **Contract mapping** (`Chat.tsx:16-21, 35-53`). Archived wins over replying, so there is never
  a Stop on an Archived Conversation. That fits Q16 (archiving Stops the Reply first). The
  Transcript's `replying` follows `status` even when Archived, which is honest during that short
  window. `send`'s boolean is passed straight through, and `stick()` runs only on `true`. `stop`
  is passed as is. Memoised on the right deps.
- **The race fix.** It is correct. Scroll events are dispatched before ResizeObserver callbacks in
  a frame. A late event therefore reads `top == lastTop` while `scrollHeight` has grown, and the
  direction check no longer reads that as the User leaving. F2 re-verified red 3 out of 3 runs.
- **Sending again after scrolling up mid-Reply.** Send is not possible mid-Reply (Stop replaces
  it). After the Reply, an accepted send runs `stick()` synchronously. The Message then grows the
  content, and the ResizeObserver follows it. Covered by "shows the User's new Message after they
  send it from higher up". A refused send does not scroll.
- **Cleanup and performance.** One ResizeObserver per mount, disconnected on unmount, and the
  effect runs once. Each delta costs at most one observer callback per frame. Layout is already
  clean there, so reading `scrollHeight` and writing `scrollTop` cause no thrash. `onScroll` only
  reads. Nothing runs per render.
- **Double announcement.** The scroller has no role or name today, so the log is announced once.
  Keep it that way when fixing S2.
- **Tests.** Queries use roles and names (`log "Conversation"`, `article "User"/"Assistant"`,
  `textbox "Message"`, buttons, `status`, `alert`), with text only for copy. The fake parent
  records calls into `calls`, with no spies or mocks. Names describe behaviour. 3 runs were
  stable, and the scrolling tests use deterministic rerenders and frame waits. The one gap is S1.
- **Screenshots.** `chat-replying.png` is scrolled to the newest Message, with the cursor,
  "Assistant is replying…" and Stop. `chat-failed-archived.png` shows the inline error, the
  disabled Composer and the Archived note. `chat-empty.png` shows the empty state and an
  `aria-disabled` Send. They back the SUMMARY claims. The known cursor-on-its-own-line cosmetic
  issue is visible, as SUMMARY says.
- **Plan decisions.** All five Step 5 decisions are sound. The empty Archived copy is a good
  call. The note that step 6 must give Chat a bounded height is the key handoff, and it is
  recorded.
