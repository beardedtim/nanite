# Summary: transcript-phases

The Transcript now works out the Reply in progress, and its phase, from `messages` alone. A Waiting
Reply shows no cursor and the status line reads "Dialing the Assistant…"; a Streaming Reply shows
the cursor and "Assistant is replying…". `replying` is gone from `TranscriptContract`, and Chat no
longer passes it. `ChatContract` is unchanged.

## Files changed

- `packages/widgets/transcript/Transcript.tsx`: `replyInProgress(messages)` (the last Message, when
  it is the Assistant's and `replying`) gives the phase; `statusText` maps phase to the status
  line; the cursor (including the empty-Reply fallback) shows only for `phase: "streaming"`. A
  Waiting Reply keeps `aria-busy="true"`/`aria-live="off"`. The status line keeps `role="status"`.
- `packages/widgets/transcript/TranscriptContext.ts`: `replying` removed from the contract.
- `packages/widgets/transcript/transcript.test.tsx`: `replying` removed from every fake contract;
  "shows a cursor for a Reply that has said nothing yet" renamed to a Streaming case; two new tests
  (Waiting Reply: no cursor, still an empty busy article named "Assistant"; status reads "Dialing
  the Assistant…", then "Assistant is replying…" with the cursor once Streaming).
- `packages/features/chat/Chat.tsx`: builds the Transcript contract from `messages` only.

`packages/features/chat/*.test.tsx` needed no change: they already carried `phase: "streaming"`
from node `use-cases`, and never passed `replying` to the Transcript.

## Claims and evidence

| Claim | Evidence |
| ----- | -------- |
| Tests before: widgets 39, features 60. After: widgets 41, features 60 | baseline run in this session (also `../00-baseline.log`); `repeat-runs.log` |
| Every new or changed behaviour has a test that went red once, file restored byte-identical | `red-tests.md`, `red-*.log`, `red.sh` |
| Widget and feature suites pass 3 runs in a row | `repeat-runs.log` |
| In the running app a Streaming Reply shows the cursor and "Assistant is replying…" | `02-streaming.png`, `flow.webm` |
| In the running app the status line went `""` → "Dialing the Assistant…" → "Assistant is replying…" → `""` | `record.log` (MutationObserver on the `role="status"` element, `record.mjs`) |
| Finished Reply: no cursor, empty status, Send back | `03-finished.png` |
| `pnpm fmt` then `pnpm code-check` exit 0 with no diagnostics | `code-check.log` |

## Deviations

None from the node's row. The Chat feature tests were listed under "files" but needed no edit (see
above).

## Observation, not changed

In `02-streaming.png` the cursor sits on its own line below the streaming text. That is how the
`Markdown` component (`packages/components`) has always drawn it: the cursor is an inline span
after the rendered paragraph block. Not part of this node.

## Unverified

- "Dialing the Assistant…" was not screenshotted in the running app: it shows for an instant, until
  the echo's first chunk (no pause before `started` yet; node `scripted-start`). Its presence is
  backed by `record.log` and the widget test only.
- What a real screen reader announces; only the `role="status"` text is checked.
