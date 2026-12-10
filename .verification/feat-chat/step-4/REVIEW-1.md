# Step 4 review, round 1

VERDICT: CHANGES REQUESTED

One reproduced user-facing bug (double-click on Send Stops the Reply). Everything else is sound or a nit.

## What I ran

- `timeout 300 pnpm code-check` in the repo: **exit 0**. Biome lint with `--error-on-warnings` is clean. Tests: use-cases 119, components 34, adapters 65, widgets 35, features 40, web 25, all passing.
- Spot-checked 3 red-test entries in a scratch copy of the repo, run one at a time and never alongside the repo's code-check. All 3 went red with the failure recorded in `red-tests.md`:
  - **C6.** Send `disabled={!canSend}` in place of `aria-disabled`: "keeps focus on the button when Send turns into Stop" fails on `toHaveFocus()`.
  - **T6.** `aria-busy` removed: "keeps a Reply in progress out of the announcements…" fails on `toHaveAttribute("aria-busy", "true")`.
  - **M1.** `clobberPrefix` removed: "links each text's footnotes to its own notes…" fails with `expected '\nFirst note. ↩\n' to contain 'Second note.'`.
- Probes in the scratch copy (the copy has since been deleted):
  - **Remount key.** Changed it to `key={message.id}`. All 10 Transcript tests still pass (see nit N1).
  - **Double-click on Send.** Used a stateful fake contract where `send` flips `state` to `"replying"`. `dblClick()` on Send recorded `["send:Hi", "stop"]` (see S1).
  - **Footnote navigation.** Rendered two `<Markdown>` texts with `[^1]`. React 19.3 `useId` gives `_r_0_` / `_r_1_` prefixes, so ids are `_r_1_-fn-1`, `_r_1_-footnote-label` and so on. All ids are unique and are valid in fragments and CSS without escaping. Clicking the second reference set `location.hash` to `#_r_1_-fn-1`, and `:target` was "Second note. ↩". The links work.
  - **Archived Send.** Computed style is `disabled`, `aria-disabled="true"`, opacity 0.5 and `cursor: not-allowed`. In `composer-archived.png` the button looks darker than the blank-text Send in `transcript-empty-reply.png`. That is probably a capture taken mid-transition, not a styling bug.

## Findings

### should-fix

**S1. Double-clicking Send immediately Stops the Reply it just started** (`packages/widgets/composer/Composer.tsx:72` and `:79`)

- **Defect.** Send and Stop share one DOM button (`key="action"`) on purpose, so focus survives the swap. As a result, the second click of a double-click lands on Stop. The first click calls `send` and the parent flips `state` to `"replying"`. The button node is reused with `onClick={stop}`, and the second click calls `stop`.
- **Reproduced.** Using the stateful fake contract described above, a `dblClick()` on Send records `["send:Hi", "stop"]`.
- **Keyboard variant.** A keyboard user who holds Enter on a focused Send button hits the same problem, because auto-repeated Enter fires `click` on a button.
- **Failure scenario.** Many users double-click buttons out of habit. With the echo Assistant, they type "Hello", double-click Send, and see an empty Assistant Message marked "Stopped". Their send seems to have done nothing.
- **Fix.**
  - Ignore Stop activations that arrive right after the swap. For example, ignore `event.detail > 1`, and also ignore any click within roughly 300–500 ms of the slot becoming Stop, tracked with a ref set when `state` turns `"replying"`. That keeps the same-button focus design.
  - Add a test with a stateful fake contract: double-click Send and expect only `["send", …]` to be recorded.

### nit

**N1. Nothing tests the remount-on-settle trick** (`packages/widgets/transcript/Transcript.tsx:111`, `transcript.test.tsx:154-184`)

- The Q28 announcement depends entirely on the key changing from `id:replying` to `id:settled`. I replaced it with `key={message.id}` and all Transcript tests stayed green. This is because the test re-queries `reply` after `rerender`, so it only sees the new attributes.
- Failure scenario: a later "simplify the key" refactor silently stops screen readers from announcing any Reply.
- The plan acknowledges this ("not testable through roles"). A cheap guard is still possible. Hold `reply.element()` before the rerender and assert that it is no longer connected afterwards, with a comment explaining that the remount is the announcement mechanism. It is a structural assertion, but it is the only observable stand-in for "announced once".

**N2. A failed Reply's error is probably announced twice** (`Transcript.tsx:83`)

- On settle, the remounted article is a log addition that includes the error text. The error text is also a newly inserted `role="alert"`.
- NVDA/JAWS with Chromium typically speak both: the alert, then the log addition that contains it.
- Q12 asks for `role="alert"`, so this is acceptable. Note it in the "Unverified" list, or keep the alert and give the log copy `aria-hidden`. The second option is fiddly, so it is not required.
- Not verified with a screen reader.

**N3. The IME guard is incomplete and untested** (`Composer.tsx:35-41`)

- Safari fires the IME-confirming Enter `keydown` after `compositionend`, with `isComposing === false` and `keyCode === 229`. A Japanese or Chinese user on Safari would send mid-composition.
- Add `|| event.keyCode === 229`, which is the usual guard.
- It can be tested without spies by dispatching a `KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true })` on the textbox and asserting that nothing was sent. SUMMARY already lists this as unverified.

**N4. The draft is lost if the parent refuses a send** (`Composer.tsx:32-33`)

- This is accepted in the plan, but it matters for step 6. Step 1's notes say the provider must refuse a second send synchronously, and `sendMessage` can throw before any event. In both cases the Composer has already cleared the text.
- Consider making `send` return `boolean` now, while the contract is new, so step 6 does not need a contract change. Otherwise record the decision explicitly for step 6.

**N5. Focus and the virtual cursor are lost on settle** (`Transcript.tsx:111`)

- The cost is documented. It also hits screen-reader users who are reading a Reply in browse mode while it streams: their virtual cursor jumps when the node is replaced.
- This is acceptable for v1, given that the remount is the only reliable way to get one announcement. Remounting causes no visual flicker, because it happens in the same commit.
- Worth one more line in the plan's cost note.

**N6. One screenshot pairs states that cannot occur together** (`transcript-empty-reply.png`)

- The Transcript shows "Assistant is replying…" while the Composer shows a blank-text Send (state `"ready"`). The real feature would show Stop.
- It is evidence for the aria-disabled styling, not a defect, but a caption would avoid confusion.

## Deviations and decisions, judged

- **Contract pattern.** Fine.
  - `TranscriptContract`/`TranscriptContext`/`useTranscript` and `ComposerContract`/`ComposerContext`/`useComposer` follow the pattern: null default, throws, and the throw is tested.
  - The widgets import only types from `@nanite/use-cases`, and it is a devDependency, matching the notes widgets.
  - Neither widget imports another.
  - `index.ts` exports both widgets, contexts, hooks and types.
- **Log / status / article scheme.** Sound.
  - The status is outside the log and always rendered, which is right: inside the log it would be announced twice and pollute the log's history.
  - Articles are labelled "User" / "Assistant" through `aria-labelledby`, using GLOSSARY terms.
  - A Reply in progress has `aria-live="off"` plus `aria-busy`, and its cursor is `aria-hidden`. A newly inserted in-progress article should not be announced, but that is unverified, as SUMMARY says.
  - A failed Message shows an `alert` and a Stopped one shows "Stopped" text.
- **Exhaustive switch.** `part.kind satisfies never` in `default` is correct for a single-member union. T9 shows it failing to compile when a second kind is added.
- **Composer.**
  - Enter sends and Shift+Enter adds a new line.
  - Blank text is never sent, and text is sent as typed.
  - Enter is a no-op during a Reply, and the draft is kept during a Reply.
  - `aria-disabled` for blank text versus `disabled` for archived is well reasoned. C6 proves focus survives the swap.
  - The archived note is the textbox's accessible description (tested).
  - The draft clears after send.
  - The single-button choice is right for focus but needs the guard in S1.
- **Footnote ids.** Fixed inside `Markdown` with no new prop, which is a good decision.
  - The ids are valid, and the links navigate (probe above).
  - The test change is not a weakening. The old literal href check became a pattern, but the new test resolves each reference's target, checks each `aria-describedby` and asserts that every id on the page is unique. M1 and M2 show it catches both halves of the fix.
- **Screenshots.**
  - Layout is clear: User bubbles on the right, author lines, Stopped and error lines, status, Composer.
  - The known cosmetic issues are visible: the cursor sits on its own line, and the footnote superscript is a thin underline. Both are recorded as not done, and neither blocks.
- **No auto-scroll.** Deferring it to step 5/6 is correct, since the widget does not own the scroller.
