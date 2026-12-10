# Step 5 review, round 2: Chat feature

VERDICT: APPROVE

Round 1 found two should-fix issues (S1, S2) and one nit (N1). All three are addressed. I found
no new blockers or should-fix issues.

## What I ran

- `timeout 300 pnpm code-check` exits 0. Counts: features 60/60, use-cases 119, components 34,
  adapters 65, widgets 39, web 25.
- I ran the features suite 3 times, one after another: 60/60 each time.
- All the following ran in a scratch copy, one run at a time, with nothing running in the repo.
  The copy is now deleted.
  - **Round-1 10 px probe, re-run.** I scrolled up 10 px, then rerendered with one more
    paragraph, 12 times. The scroller now ends more than 100 px from the bottom. Before the fix
    it ended at 0 px.
  - **Shrinking content.** With the area at the bottom, I rerendered the Reply from 10
    paragraphs down to 3, then up to 12. It still follows: the distance from the bottom stays
    under 2 px.
  - **Conversation replaced by a shorter one, which then grows.** It still follows.
  - **The hook's own scroll under rapid growth.** I ran 28 rerenders, waiting a frame only after
    every third. The area ends at the bottom. I ran this together with the F2 race test 5 times:
    5 out of 5 green.
  - **Red checks on the new code:**
    - The round-0 check order makes the new small-steps test fail. The 32 px test is also where
      the round-1 probe failed.
    - The naive "not at the bottom" check fails both "follows a Reply as it streams in" (F2) and
      the small-steps test. It failed 3 out of 3 runs.
    - Removing `tabIndex={0}` fails the keyboard test on its `tabindex="0"` assertion.
  - These match `red-tests.md` R1-S1 and R1-S2-no-tabindex.
- I looked at `chat-keyboard-focus.png`.

## Round 1 findings

- **S1 (fixed).** `useStickToBottom.ts:45-49` now checks direction first. My checks of the new
  logic:
  - **Re-arming on the way back down.** Scrolling down until within 32 px of the bottom re-arms
    following. "follows again once the User scrolls back down" covers it, and it is green.
  - **The hook's own scroll.** `toBottom` sets `lastTop` after writing, so the hook's own scroll
    event, even a late one, has `top >= lastTop`. It never reads as the User leaving.
  - **F2 race.** Still fixed, and still covered.
  - **Shrinking content.** When the content or the viewport shrinks while at the bottom, the
    browser clamps `scrollTop` and the area stays at distance 0. The `distance > 1` guard then
    keeps following.
  - **The test.** "stays where the User scrolls up to in small steps…" is the probe's case, and
    the round-0 order fails it.
- **S2 (fixed).** `Chat.tsx:65-85`. The scroll area is now `role="group"`, named "Messages",
  with `tabIndex={0}` and an inset focus-visible outline. I judged the pattern sound:
  - **No double announcement.** A group is not a live region. Only the inner `log` is live, so a
    new Message is announced once. Its name, "Messages", differs from the log's
    "Conversation". A screen reader entering says "Messages, group", then "Conversation, log",
    which reads naturally. A `region` would have added a landmark; a group does not.
  - **Tab order.** Messages group, then any links inside Messages (Markdown links, footnotes),
    then the "Message" textbox, then Send or Stop. That follows reading order, and one tab stop
    for the history is the usual pattern for a scrollable log (axe's
    `scrollable-region-focusable`).
  - **Mouse focus.** Clicking in the area focuses it, but `_focusVisible` shows the outline
    for the keyboard only.
  - **The test.** It finds the area by role and name, expects focus on the first Tab, scrolls with
    PageUp, and checks that the Reply does not pull it back down. Asserting the `tabindex`
    attribute is a small step toward testing structure. It is justified, because Chromium
    focuses scrollers by itself and this is the only way a Chromium test can protect WebKit
    users. The comment explains why.
- **N1 (handled).** The plan now records that step 6 must use `<Chat key={conversationId} />`.
- **The screenshot.** In `chat-keyboard-focus.png` the focus ring is visible on all four sides
  and drawn inside the area, so the Composer border does not clip it. The area is scrolled up
  mid-Reply, as SUMMARY says. The "Stopped" Message is an earlier Reply, the live one is below
  the fold, and Stop is shown. All consistent.

## nit

### N3. The `distance > 1` shrink guard is never needed in Chromium and has no test

`packages/features/chat/useStickToBottom.ts:45`. I removed `&& distance > 1` and ran both the
scrolling suite and the shrink probe: all green. When content shrinks, the ResizeObserver's
`toBottom` updates `lastTop` before the scroll event's direction check sees a smaller `top`, so the
guard never decides anything. It is cheap protection for other event orderings, so keep it. But
the comment and the plan describe it as the thing that keeps following on shrink; it is only a
fallback. No action needed beyond softening the comment, if wanted.

### N4. A tab stop when nothing scrolls

When the Conversation is empty or short, "Messages" is still a tab stop with nothing to scroll.
This is harmless and common. Making `tabIndex` depend on overflow would need measuring and is not
worth it now.

## Still open (as SUMMARY says)

- Tests run only in Chromium. The WebKit and Firefox keyboard path is covered by the `tabindex`
  assertion, not by running those browsers.
