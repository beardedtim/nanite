# Review 1: transcript-phases

VERDICT: APPROVE

## Findings

No blockers, nothing should-fix.

- **nit**: `.verification/feat-reply-started/transcript-phases/` has no `HANDOFF.md`. Node
  `app-journeys` asserts what this node renders, so a short note would help it: the exact copy
  `Dialing the Assistant…` (with U+2026, not three dots), that it lives in the `role="status"`
  element outside the `log`, and that a Waiting Reply has no `▍` cursor, which a journey can assert
  while it holds `started` back. The plan already gives the copy, so nothing blocks.
- **nit**: `MANUAL_TEST_STEPS.md` Setup sends the dev server log to `/tmp/dev.log`. That is a shared
  path that other worktrees running at the same time could overwrite. A path in the evidence folder
  or the scratchpad would be safer. The steps still run as written.
- **nit**: `packages/widgets/transcript/transcript.test.tsx:165` uses
  `expect(reply.element().textContent).toBe("Assistant")`, a one-off synchronous DOM read. It holds
  only because the awaited assertions before it have already settled. An awaited
  `expect.element(reply).toHaveTextContent(/^Assistant$/)` (or similar) would match the rest of the
  file. It still asserts visible text, so it meets TESTING.md.
- **nit**: `packages/widgets/transcript/Transcript.tsx:41-45` checks `outcome?.state === "replying"`
  twice. `streaming` could be `inProgress && outcome.phase === "streaming"`. TypeScript may not
  narrow `outcome` through the `inProgress` alias, so the current form may be on purpose. It is
  harmless.

## Checked and sound

- **Scope against the DAG row and Design 7–9.**
  - `replyInProgress(messages)` takes the last Message when it is the Assistant's and `replying`,
    and returns its phase. `statusText: Record<ReplyPhase, string>` gives "Dialing the Assistant…"
    and "Assistant is replying…", and is exhaustive by type.
  - A Waiting Reply gets no cursor and no empty-text fallback cursor. A Streaming Reply keeps both.
  - `aria-busy="true"` and `aria-live="off"` still key off `inProgress`, so a Waiting Reply is an
    empty, busy `article` named "Assistant".
  - The status line keeps `role="status"` and is always rendered.
  - `replying` is gone from `TranscriptContract`. `Chat.tsx` builds `{ messages }` only.
    `ChatContract` is untouched, and Chat still uses `status` for the Composer.
  - Nothing from another node's scope is in the diff: no adapters, no apps, no `apps/web/test`.
- **The remount-on-settle key** (`${id}:settled|replying`) is unchanged. Waiting → Streaming keeps
  the same key, so there is no spurious remount. Settling still remounts. In a probe, breaking the
  key made "keeps a Reply in progress out of the announcements until it settles" go red.
- **Layers.** The widget imports `Message`, `Part`, `ReplyPhase` and `Role` from
  `@nanite/use-cases` with `import type` only. No other `TranscriptContract` consumer exists in
  `packages/` or `apps/` (checked with grep).
- **Tests.** They query by role and text. There are no testids, spies or mocks. Two new tests and
  one renamed test cover the waiting and streaming phases, and one also checks that the status line
  is outside the log. The Chat fixtures already carried `phase: "streaming"` from `use-cases`.
  Chat's "shows that the Assistant is replying" now runs through the derived status. Its fixture
  has a `replying` streaming last Message, so it still passes for the right reason.
- **Red tests.** I reproduced entries 1, 5 and 6 of `red-tests.md` in a scratch copy, and each
  failed the test it names. I also probed three mutations that `red-tests.md` does not list, and
  each made a test fail:
  - the remount key
  - `aria-live` keyed off `streaming`
  - removing `role="status"`

  The file was restored and checked with `cmp` after each.
- **The six red logs.** Each ends `vitest exit=1` and `restore: byte-identical`.
- **Check command.** I ran `timeout 300 pnpm code-check` in the worktree, unpiped: exit 0, with no
  diagnostics. Test counts were use-cases 166, components 34, adapters 67, widgets 41, features 60
  and apps/web 33. Against `00-baseline.log` (widgets 39, features 60), that is +2 in widgets, as
  `SUMMARY.md` says.
- **Running app.** I ran it from a scratch copy on port 5211 and re-ran `record.mjs`, with its
  output pointed at the scratchpad. It printed
  `status texts seen: ["","Dialing the Assistant…","Assistant is replying…",""]`, which matches
  `record.log`. "Dialing" flashes only for an instant, as expected until `scripted-start` lands.
  I stopped the server, and `curl` on 5211 then failed.
- **Screenshots**, all opened:
  - `01-before-send.png`: empty Conversation and Send.
  - `02-streaming.png`: "word1", the `▍` cursor, "Assistant is replying…" and Stop.
  - `03-finished.png`: all 60 words, no cursor, an empty status line and Send.

  These match `SUMMARY.md`. The cursor on its own line is the existing `Markdown` behaviour, which
  `SUMMARY.md` notes.
- **`MANUAL_TEST_STEPS.md`.** Each step is one action with an observable Expect. The counts (12
  transcript tests, 60 features tests) match my runs. The copy and button labels match the code.
  The port is the implementer's own (5201), used throughout. The limits of the "Dialing" step are
  stated honestly.
- **`SUMMARY.md`** claims only what its evidence shows. Its Unverified section covers the "Dialing"
  screenshot and real screen-reader output.

Hygiene: I deleted the scratch copy and my recording output. I left no processes running.
