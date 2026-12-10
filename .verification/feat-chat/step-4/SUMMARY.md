# Step 4: Transcript and Composer widgets

## Files changed

- `packages/widgets/transcript/TranscriptContext.ts` (new): `TranscriptContract { messages, replying }`, `TranscriptContext`, `useTranscript` (throws without a provider).
- `packages/widgets/transcript/Transcript.tsx` (new)
- `packages/widgets/transcript/transcript.test.tsx` (new, 10 tests)
- `packages/widgets/composer/ComposerContext.ts` (new): `ComposerContract { state, send, stop }`, `ComposerState`, `ComposerContext`, `useComposer` (throws).
- `packages/widgets/composer/Composer.tsx` (new)
- `packages/widgets/composer/composer.test.tsx` (new, 12 tests)
- `packages/widgets/composer/FakeComposerParent.tsx` (new, test support: a parent that starts a Reply on send)
- `packages/widgets/composer/stopGuard.ts` (new: `stopGuardMs`)
- `packages/widgets/index.ts`: exports both widgets, contexts, hooks and contract types.
- `packages/components/markdown/Markdown.tsx`: footnote ids are unique per instance (`useId` prefix via `clobberPrefix` plus a small rehype plugin for `footnote-label`). No new prop.
- `packages/components/markdown/markdown.test.tsx`: footnote href asserted by pattern; new test with two texts using `[^1]`.
- `.scratch/chat/PLAN.md` (gitignored): "Step 4 deviations and decisions" under Open questions.

Test counts: widgets 17 → 39 (35 after round 0, +4 in review round 1); components 33 → 34.

## Claims and evidence

| Claim                                                                                                                                                                                                                                                           | Evidence                                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Every Transcript behaviour (log named "Conversation", author labels, failed alert, Stopped, cursor on last text Part only, cursor for empty Reply, aria-busy/aria-live on Reply in progress, status outside the log, provider error) is tested and was seen red | `red-tests.md` T1–T8                                                                                                                                               |
| A new Part kind fails to compile in the Transcript                                                                                                                                                                                                              | `red-tests.md` T9                                                                                                                                                  |
| Every Composer behaviour (send + clear, Enter / Shift+Enter, never blank, Stop while replying, typing during a Reply then sending once ready, focus kept Send → Stop, archived disabled with a note, provider error) is tested and was seen red                 | `red-tests.md` C1–C8                                                                                                                                               |
| Footnote ids are unique across several Markdown texts and each reference links to its own note                                                                                                                                                                  | `red-tests.md` M1–M2                                                                                                                                               |
| Suites are stable                                                                                                                                                                                                                                               | `repeat-runs.log` (3 runs each)                                                                                                                                    |
| The widgets look right with a sample conversation                                                                                                                                                                                                               | `transcript-replying.png`, `transcript-empty-reply.png`, `composer-ready.png`, `composer-archived.png` (taken with a temporary vitest browser test, since removed) |
| Format, lint, types and all tests pass                                                                                                                                                                                                                          | `code-check.log`                                                                                                                                                   |

## Decisions and deviations

Recorded in the plan under "Step 4 deviations and decisions". In short:

- Q28: a Reply in progress has `aria-live="off"` and `aria-busy="true"`; it remounts (new key) when it settles, so the log announces the whole Message once. The status "Assistant is replying…" sits outside the log.
- Composer: typing is allowed during a Reply; Enter and Send do nothing until `ready`, and Stop replaces Send in the same button slot so focus stays. Blank text marks Send `aria-disabled` rather than `disabled`, so focus is not dropped when the text clears after a send. Text is sent as typed.
- Footnote ids fixed inside `Markdown` with `useId`, no new prop.
- Not done: cursor still on its own line; footnote reference links have a 0px-high box (cosmetic); no auto-scroll (for step 5/6).

## Review round 1 (REVIEW-1.md)

- S1: Stop ignores clicks with `event.detail > 1`, clicks within `stopGuardMs` (400 ms) of Send turning into Stop, and repeated keydowns. Tests with a stateful fake parent (`RepliesAtOnce`): dblClick records only `send`; a quick second click is ignored, a click after the window Stops. Red: `red-tests.md` R1-C-*.
- N1: the Q28 test holds the in-progress article and asserts it is disconnected after settling. Red with `key={message.id}` (R1-T-remount).
- N3: the IME guard also checks `keyCode === 229`; tested by dispatching Enter with `isComposing: true` and with `keyCode: 229`. Red for each check.
- N4: `ComposerContract.send` returns `boolean`; the draft clears only on `true`. Tested both ways. Step 5/6 note added to the plan.
- N2, N5: noted in the plan.
- N6: `transcript-empty-reply.png` retaken with the Composer in `replying` (shows Stop) and looked at.
- Repeat runs: widgets 5/5 green (`repeat-runs.log`).

## Unverified

- That screen readers actually announce a settled Reply once (the remount-on-settle and `aria-live="off"` behaviour). Tests cover the attributes only; no screen reader was run.
- The held-key guard on Stop (`event.repeat`) is not tested: a synthetic keydown does not activate a button.
- A failed Reply's error is probably announced twice (alert plus log addition); no screen reader was run.
