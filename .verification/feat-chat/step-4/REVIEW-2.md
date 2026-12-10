# Step 4 review, round 2

VERDICT: APPROVE

The fixes resolve every REVIEW-1 finding. What is left is nits.

## What I ran

- **Code-check.** `timeout 300 pnpm code-check` in the repo exits 0. Biome lint with `--error-on-warnings` is clean. Tests: use-cases 119, components 34, adapters 65, widgets 39, features 40, web 25, all passing.
- **Widgets suite three times in the repo.** Each run reported `Tests 39 passed (39)` in about 2.8 s, with no failures. I ran these one after another, never alongside code-check or the scratch copy.
- **Probes in a scratch copy, using `FakeComposerParent`.** I deleted the copy before running anything in the repo. All results are with the current code:
  - **A. `dblClick()` on Send.** Recorded `[["send","Hi"]]`. The round-1 S1 reproduction, which recorded `["send:Hi","stop"]`, no longer happens.
  - **B. Enter on the focused Send, wait 600 ms, one Enter.** Recorded `send`, then `stop`. One keyboard press still Stops.
  - **C. Enter on Send, wait 600 ms, one Space.** Recorded `send`, then `stop`.
  - **E. Space on Send, wait 600 ms, one Space.** Recorded `send`, then `stop`.
  - **D. Held Enter.** Playwright's `userEvent.keyboard("{Enter>}")`, sent several times, produced only `repeat: false` keydowns, so it cannot simulate real auto-repeat. The `event.repeat` path is therefore untested, as SUMMARY says.
    - By reading the code: Chromium activates a button on Enter from the keypress that follows keydown. `preventDefault()` on a repeated keydown suppresses that keypress, so the held repeats cannot click.
    - Space activates on keyup, so holding it clicks once.
    - Non-repeat presses are untouched, as B, C and E show.
  - **Timing headroom.** I measured from the start of the second Playwright click to its end, across 5 runs: 45, 50, 50, 49 and 49 ms. The guard is 400 ms, so the "ignores a quick second click" test has about 8x headroom. It is not flaky here, though it is timing-based (see N2).
- **FakeComposerParent is test-only.**
  - It is not exported from `packages/widgets/index.ts`, and the package's only export is `./index.ts`.
  - Only `composer/composer.test.tsx` imports it.
  - Nothing ships it. It is type-checked with the package, which is fine.
- **Retaken `transcript-empty-reply.png`.** It now shows "Assistant is replying…" and an empty Reply with the cursor, with **Stop** in the Composer. The states are consistent, so N6 is resolved.

## Round-1 findings

- **S1, double-click Stops the Reply: fixed.**
  - `Composer.tsx:51-72` ignores clicks with `detail > 1`, and clicks within `stopGuardMs` (400 ms) of Send turning into Stop. It also cancels repeated keydowns on Stop.
  - Mounting while already replying is not treated as a turn, because `previousState` starts at the mounted state. That is tested.
  - `useLayoutEffect` records the turn in the same commit, before any later click.
- **N1, remount untested: fixed.** `transcript.test.tsx:170` and `:187` hold the in-progress article and assert that it is disconnected after it settles. The test shows red with `key={message.id}`.
- **N2 and N5: documented** in the plan's step 4 notes and in SUMMARY's "Unverified" list.
- **N3, IME guard: fixed.** `keyCode === 229` is now checked. Both the `isComposing` and the 229 variants are tested by dispatching keydown events, with no spies.
- **N4, draft lost on a refused send: fixed.**
  - `send` returns `boolean`, and the draft clears only on `true`. Both cases are tested.
  - The plan has a note for steps 5 and 6.

## Findings

### nit

**N1. A rapid run of clicks on Stop can keep being ignored** (`packages/widgets/composer/Composer.tsx:55`)

- `event.detail` keeps counting while clicks stay within the OS double-click interval of about 500 ms.
- Scenario: a User clicks Send, then hammers Stop every 300 ms. Every Stop click has `detail` of 2 or more, so none of them Stops until they pause.
- This is an edge case, and a pause fixes it.
- An alternative is to drop the `detail` check and rely on the time guard alone, since the double-click's second click always falls inside 400 ms anyway. Optional.

**N2. The guard test depends on wall-clock time** (`composer.test.tsx:230-244`)

- The "quick second click" must land within 400 ms of the swap. It takes about 50 ms here.
- A badly overloaded CI runner could make it fail.
- Acceptable for now. If it ever flakes, stub the time source through `vi.useFakeTimers({ toFake: ["performance"] })` rather than raising the guard.

**N3. SUMMARY names the stateful fake `RepliesAtOnce`, but the file and component are `FakeComposerParent`.**

- `.verification/feat-chat/step-4/SUMMARY.md`, "Review round 1" section.
- This is only stale wording.

**N4. The held-key `event.repeat` guard has no automated test** (`Composer.tsx:64-72`)

- This is acknowledged in SUMMARY, and Playwright cannot produce `repeat: true` keydowns this way.
- The behaviour is correct by reading the code, and probes B, C and E confirm single presses still work. No action needed.
