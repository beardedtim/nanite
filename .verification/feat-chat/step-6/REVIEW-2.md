# Step 6 review, round 2

VERDICT: CHANGES REQUESTED

One should-fix is left, and it is cosmetic. Removing the Assistant screen's padding (my round-1 N4)
pushed Chat against both edges of the window. Every other round-1 item is fixed, and I checked each
fix.

## What I ran

- `timeout 300 pnpm code-check` (unpiped): **exit 0**.
  - `check:lint` prints only `Checked 187 files in 125ms. No fixes applied.`: no info, warning or
    error lines.
  - Prettier and types are clean.
  - All suites pass: use-cases 119, components 34, adapters 65, widgets 39, features 60,
    app-web 33.
- The `apps/web` suite twice more, run one after the other: 33/33 both times. Together with
  code-check's run, that is 3 clean runs.
- **The scrolling test still guards.** In a scratch copy I put the near-bottom check before the
  direction check in `useStickToBottom.ts` (step 5's old bug). The rewritten test "stays where the
  User scrolls up to in small steps while a Reply streams in" fails; the other 6 pass. This matches
  `red-tests.md` S1. The recursive helper runs the same steps in the same order as the old loop.
- **Manual steps on a dev server.** I ran a dev server in the scratch copy on port 5199 and drove
  it with Playwright at 1280x720. Each step below matched its **Expect**:
  - Step 1: `/assistant` opens, its link has `aria-current="page"`, and the empty-state text shows.
  - Step 2: an empty or all-spaces send is refused, and nothing is sent.
  - Step 3: Shift+Enter adds line breaks and sends nothing.
  - Step 4: Enter clears the box and Stop shows.
  - Step 5: after about 1 s the Reply has its heading and Send is back.
  - Step 7: the tags show as literal text, and no `<form>` appears.
  - Step 10: double-clicking Send sends once, and all 150 words arrive with no "Stopped".
  - Step 13: the page height equals the window height (720).
  - Step 15: I left for Notes for 8 s; on return the Reply was finished with 150 words, and Send
    was back.
  - Step 16: at 800x300 the page scrolls (393 > 300), and the Messages area is 159 px tall.

  I then killed the server by PID, confirmed the port was free, and deleted the scratch copy.

## Round-1 findings

| #      | Status                                                                                                                                                                 |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1     | Fixed. The test loop is now a recursive helper, and code-check prints no diagnostics. The test still guards (probe above).                                             |
| S2     | Fixed. The steps state the echo timing (40 ms per word), define "long Message" (150 words, about 6 s), and step 15 now waits about 8 s. My run of step 15 confirms it. |
| N2     | Fixed. A comment at `useConversationsState.ts:152-155` says `send`'s refusals must match `sendMessage`'s.                                                              |
| N3     | Fixed. With `minHeight="20rem"` the page scrolls in a short window. Step 16 and screenshots 07 and 08 show it, and so did my 800x300 probe.                            |
| N4     | Padding removed. This causes S1 below.                                                                                                                                 |
| N5     | Recorded as plan follow-ups: one shared page-heading style, and smaller, lower-level Markdown headings in Messages.                                                    |
| N1, N6 | No action was needed.                                                                                                                                                  |

## Findings

### should-fix

**S1. Chat now touches both edges of the window**
(`apps/web/src/screens/assistant/AssistantScreen.tsx:32`).

With no padding on the screen, `01`–`06` show:

- the Message box's border running from x=0 to x=1280, with Send flush against the right edge;
- the User bubbles ending at the right edge (about x=1276);
- the Assistant's Messages and the "Message" label starting at x=0.

Meanwhile the nav links start at x=16, so the page content no longer lines up with them. Notes
touches only the left edge: its "New note" button starts at x=0, and its right side is empty
space (`05`). So the Assistant now looks worse than Notes, not merely the same. On a real window,
the Message box border can merge with the window frame.

- Failure scenario: open `/assistant` at any width. The input and Send button sit hard against the
  window edges, and the Messages are out of line with the navigation above them.
- Fix: put `paddingInline="4"` on `<main>` in `Shell.tsx`. Every screen then lines up with the
  nav's 16 px. Notes, Home, About and Not found move 16 px right, which is deliberate, so redo
  `shell-layout-compare.md` as an expected 16 px shift. The narrower alternative is to restore
  `paddingInline="4"` on the Assistant screen only. Either way, re-record `01`–`08`.

### nit

**N1. The 20rem minimum height has no test.** SUMMARY notes this. The screenshots and my probe
cover it, and it is cosmetic.

## Evidence

- **All 8 PNGs match the steps they are cited for:**
  - `01`: empty state.
  - `02`: streaming, with the cursor, status and Stop.
  - `03`: finished.
  - `04`: Stopped, with earlier Messages scrolled under the heading.
  - `05`: Notes.
  - `06`: the Conversation kept, scrolled to the newest Message.
  - `07`: an 800x300 window with the Composer cut off at the bottom.
  - `08`: the full page at 800x300, with Send reachable by scrolling.
- **`MANUAL_TEST_STEPS.md`:**
  - It is complete, matches the UI text, and someone with no context can follow it.
  - Step 3's code block makes the Shift+Enter input unambiguous.
  - Step 9 cites `04-stopped.png`, whose input was "A long one: word1…word120" rather than 150
    copies of `word`. The difference does not matter for what the step checks.
- **`red-tests.md` S1** is real: I reproduced the failure myself.
