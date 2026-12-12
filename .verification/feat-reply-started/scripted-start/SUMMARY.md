# Summary: node `scripted-start`

## Files changed

- `packages/adapters/memory/scriptedAssistant.ts`: `{ start: true }` step; `scriptSchema` (a
  `superRefine` over the step array) checks `start` at most once and never after a `say` that sends
  text, so `parseSteps` fails the Reply before anything is sent; `startReply` sends `started` once,
  called by the `start` step, by `say` before its first chunk of text, and before `finished`;
  `playStep` ends `else if ("hang" in step) … else { step satisfies never; }`;
  `echoScriptWith(waitMs, startWaitMs)` puts `{ wait: startWaitMs }, { start: true }` first; new
  `echoStartWaitMs = 300`, used by `echoScript`. `ScriptStep` and `createScriptedAssistant`
  docblocks describe `start` and the implied start.
- `packages/adapters/index.ts`: exports `echoStartWaitMs`.
- `packages/adapters/memory/scriptedAssistant.test.ts`: `started` added to every exact chunk list;
  "finishes with no Part when it says nothing" renamed "starts just before finishing, with no Part,
  when it says nothing"; one more `next()` in "stops between deltas"; new `createScriptedAssistant
  start` block (8 tests).
- `packages/adapters/memory/scriptedAssistantTiming.test.ts`: one more `next()` in the two tests that
  pull past the first text; new tests for a leading `wait` and a leading `hang` before any start.
- `packages/adapters/memory/echoScript.test.ts`: `echoScriptWith(10, 10)` and `started` in its exact
  list; new "waits before it starts" (fake timers, `echoStartWaitMs`); "waits between words" first
  runs fake time past `echoStartWaitMs`.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| Adapters tests 67 → 78, all passing | `baseline.log`, `code-check.log` |
| Explicit start, implied start before the first text / before `finished`, leading wait/hang not started, invalid scripts fail before any chunk, echo's 300 ms pause, all observable through the real adapter | `manual-run.log` (`drive-script.mts`, `exit=0`, `ALL OK`) |
| Every new or tightened test went red under one bug per behaviour, and each source file was restored byte-identical | `red-tests.md`, `red-*.log`, `red-driver.log` |
| `playStep` is exhaustive | `red-hang-falls-into-else.log` (TS1360) |
| Timing suites stable | `repeat-runs.log` (5 runs, 78/78 each) |
| `pnpm fmt` then `pnpm code-check` exits 0 with no warnings; other packages unchanged (use-cases 166, components 34, widgets 39, features 60, apps/web 33) | `code-check.log` |

## Deviations

1. The order rules are a zod `superRefine` on the array schema, so their errors come out through
   the same `The Assistant's script is invalid:` message and `z.prettifyError` as a bad step (with
   the step's index), instead of a separate check after parsing. Same behaviour the plan asks for.
2. The helper that sends `started` is named `startReply`, not `start`, because Biome's `noShadow`
   flags the `start` loop variable in `chunksOf`.
3. The brief says Stop's guard is 500 ms; the guard is `stopGuardMs = 400`
   (`packages/widgets/composer/stopGuard.ts`) and 500 is the app tests' `pastStopGuardMs`.
   `echoStartWaitMs = 300` is below both.
4. `echoScript` uses an explicit `{ start: true }` after its pause. Its chunks would be the same with
   the implied start; the explicit step just says what the script means.

## Unverified

- The running web app was not opened: the 300 ms pause before the echo starts is not visible on
  screen until node `transcript-phases`, and its timing is shown only by `manual-run.log`.
