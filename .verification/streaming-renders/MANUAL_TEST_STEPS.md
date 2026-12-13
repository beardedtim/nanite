# Manual test steps: stream a Reply without re-rendering the whole Conversation

## Setup

From the repo root, on branch `streaming-renders`:

```sh
task install
tar -xJf .verification/streaming-renders/evidence.tar.xz -C .verification/streaming-renders
```

## Steps

1. `.verification/streaming-renders/measure.sh after`
   **Expect:** three `M1` lines with `totalActualDurationMs` near 220 (the before runs in
   `measurements.log` are near 7,200, so at most 20% means at most ~1,440), and three `M2` lines whose
   `commits` is at most `frames + 5` (about 90 commits over about 89 frames; before was 305
   commits). The script removes its temporary copies:
   `git status --porcelain -- packages apps` prints nothing afterwards. (evidence: `measurements.log`)
2. `grep -n "current.current\|pendingFrame\|cancelAnimationFrame\|animation frame" apps/web/src/state/useConversationsState.ts`
   **Expect:** `fold` assigns `current.current = chatReducer(...)` before `requestAnimationFrame`;
   `send` passes `conversationIn(current.current, id)`; the cleanup calls
   `cancelAnimationFrame(pendingFrame.current)` then sets `pendingFrame.current = null`; "animation
   frame" appears in the doc comment above `useConversationsState`.
3. `grep -n "setState" apps/web/src/state/useConversationsState.ts`
   **Expect:** one `useState` declaration and one call, `setState(current.current)`, inside the
   frame callback; `archive` and `unarchive` call `fold`.
4. `grep -n "memo(" packages/components/markdown/Markdown.tsx packages/widgets/transcript/Transcript.tsx packages/widgets/composer/Composer.tsx`
   **Expect:** 1 match in Markdown.tsx, 2 in Transcript.tsx (MessageView, Transcript), 1 in Composer.tsx.
5. `for p in widgets features components app-web; do pnpm --filter @nanite/$p test || echo FAIL $p; done`
   **Expect:** 41, 71, 34 and 62 tests pass; no `FAIL` line.
6. `git diff main --stat -- '*.test.ts*'` and `git diff main --stat -- packages apps services`
   **Expect:** the first prints nothing; the second lists only `Markdown.tsx`, `Composer.tsx`,
   `Transcript.tsx` and `useConversationsState.ts`.
7. `task check`
   **Expect:** exits 0 with no warnings. (evidence: `check.log`)
8. Optional, by eye: `task dev`, open `http://localhost:5173/assistant`, sign in as `alice` / `alice`,
   send a long Message.
   **Expect:** the echo streams in word by word with a cursor, the Composer shows Stop, then the
   Reply settles and Send returns. Not run by the builder (see Not covered).

## Not covered

- Step 8 was not run live: the browser automation's typed input did not reach the textarea. The
  same streaming path is covered in real Chromium by the app tests and by M2.
- Timings in M1 vary by machine; the ratio to the before runs is what matters.
