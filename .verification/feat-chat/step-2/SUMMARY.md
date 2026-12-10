# Step 2: scripted Assistant adapter

## Files

- `packages/adapters/memory/scriptedAssistant.ts` (new): `createScriptedAssistant(script)`,
  `echoScript`, `echoScriptWith(waitMs)`, `echoWaitMs`, types `Script`, `ScriptStep`.
- `packages/adapters/index.ts`: exports the above.
- Tests (new): `packages/adapters/memory/scriptedAssistant.test.ts` (10),
  `scriptedAssistantTiming.test.ts` (5), `echoScript.test.ts` (2).

## What was built

`AssistantApi` (type-only import) played from a script `(messages) => Step[]`, Steps `say`
(+`chunkSize`), `wait` (at most 2^31 - 1 ms), `fail`, `hang`, validated with zod. All `say`s form
one text Part (`partStarted` on first text, `partFinished` before `finished`). Abort rejects with
`signal.reason`, promptly during a wait or hang, and also when it lands between a wait ending and
the next step; timers are cleared and listeners removed. `echoScript` streams the last User
Message back word by word (whitespace kept), 40 ms apart.

## Review round 1

- Fixed: `sleep` and `hangUntilAborted` reject at once when the signal has already aborted. Two
  new tests (abort right after a wait's timer fires, followed by a hang / a wait), both seen red
  without the guard.
- `wait` uses `.max(2_147_483_647)` instead of the deprecated `.finite()`; tested and seen red.
- `echoScript.test.ts` "waits between words" now handles a rejection of the pending `next()`.
- `pnpm code-check` was run last, after all evidence was written and `pnpm fmt` run.

## Claims and evidence

| Claim                                                          | Evidence                              |
| -------------------------------------------------------------- | ------------------------------------- |
| `pnpm code-check` exits 0, no warnings                         | `code-check.log` (last line `exit=0`) |
| adapters tests 48 -> 65, all pass                              | `code-check.log`                      |
| Every behaviour group's test goes red on a deliberate bug (20) | `red-tests.md`                        |
| Source restored after each red run                             | `red-tests.md` (restoration lines)    |
| Timing suites stable: `memory/` run 5x, all pass               | `repeat-runs.log`                     |

## Deviations

Recorded in `.scratch/chat/PLAN.md` under "Step 2 deviations": one Part per Reply; abort rejects
with `signal.reason`; `fail` leaves the Part open; zod step validation; extra exports
`echoScriptWith` / `echoWaitMs`; fake timers in timing tests.

## Known and left as is (review nits)

- `chunkSize` slices by UTF-16 code units, so an emoji can be split across two deltas; the joined
  text is still correct.
- `script(messages)` runs eagerly in `reply()`, so a script that throws makes `reply()` throw
  synchronously, while an invalid step rejects the iteration. The port allows both and
  `sendMessage` catches both.

## Unverified

- Not run end to end through `sendMessage` in this repo's tests (adapters may not import use-case
  values); step 6's app tests will. The reviewer ran it in scratch.
- A `hang` that is never aborted and is abandoned keeps one abort listener on its per-Reply signal
  (reasoning; by design, documented).
