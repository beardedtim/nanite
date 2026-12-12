# Summary: node b6-assistant-result (plan Part B, Step 6)

`AssistantApi` reports an expected failure as a final `failed` chunk, and an abort ends the stream
quietly (D2). `sendMessage` reports a `failed` chunk as a failed Reply without starting it (D3),
using the same message as before (D4). The scripted Assistant no longer throws, except for an
invalid script (D5).

## Files changed

- `packages/use-cases/chat/ports.ts`: `ReplyChunk` gains `{ type: "failed"; error: AssistantError }`.
  New `AssistantError` (`{ kind: "unavailable"; detail: string }`). The doc comment now says
  failure is a `failed` chunk, an abort ends the stream, and a rejection is a bug.
- `packages/use-cases/index.ts`: exports the type `AssistantError`.
- `packages/use-cases/chat/sendMessage.ts`: a `failed` chunk sets `ending = "failed"` and breaks,
  before `start()`. `Ending`'s `"threw"` becomes `"failed"`, which covers a `failed` chunk and the
  safety-net `catch`. `partEvents.from` excludes `failed`. The `catch` stays as the bug net, and
  its doc comment says so.
- `packages/use-cases/chat/testChat.ts`: `abortion()` is renamed `rejectOnAbort()`, and its doc
  now says this is the bug path. New `endOnAbort()` is a well-behaved Assistant that ends quietly.
- `packages/use-cases/chat/sendMessageFailure.test.ts`: two new tests, a `failed` chunk before the
  Reply starts and one mid-Part. The throwing cases are labelled as Chat's bug-path tests.
- `packages/use-cases/chat/sendMessageStop.test.ts`: "Stops mid-Reply…" now uses a quiet-ending
  Assistant. New tests: a stream that rejects on the abort (bug path) ends as Stopped, and a
  `failed` chunk after the abort ends as Stopped. The existing "Stops promptly even when the
  Assistant ignores the signal" covers the `untilAborted` risk.
- `packages/use-cases/chat/sendMessageStart.test.ts`: "Stops a Waiting Reply…" now uses a
  quiet-ending Assistant.
- `packages/adapters/memory/scriptedAssistant.ts`: `fail` yields
  `{ type: "failed", error: { kind: "unavailable", detail } }` and ends the stream. `sleep` and
  `hangUntilAborted` resolve on abort. `emit` and both `throwIfAborted()` calls are gone.
  `play` wraps a new `playScript` and sends nothing once the signal aborts (no `partFinished` or
  `finished`). `parseSteps` still throws (D5). Doc comments are updated.
- `packages/adapters/memory/scriptedAssistant.test.ts` and `scriptedAssistantTiming.test.ts`: they
  expect a `failed` chunk and `{ done: true }` on abort instead of rejections. New test: "neither
  finishes the Part nor the Reply once the signal aborts". The timing test's recording signal no
  longer has `throwIfAborted`.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| Every changed or new test went red under a deliberate bug, and each file was restored byte-identical | `red-tests.md` |
| A `failed` chunk shows the failed-Reply message in the app | `red-tests.md` (`app-fail-finishes`), `repeat-runs.log`, MANUAL step 2 |
| The real scripted Assistant ends without rejecting on `fail` and on abort, and still rejects an invalid script | `drive-scripted-assistant.log` (exit=0) |
| In the real app on port 5207, a Message gets a Reply, and Stop during a Reply ends in Stopped | `record.log`, `01-reply-finished.png`, `02-streaming-before-stop.png`, `03-stopped.png` (opened and checked), `flow.webm` |
| Stop on an Assistant that ends quietly ends in Stopped | `sendMessageStop` "…when the Assistant ends quietly", red under `stop-decided-by-ending` |
| `untilAborted` still Stops promptly when the Assistant ignores the signal | red under `untilAborted-race` (times out) |
| `git grep -n throwIfAborted packages/adapters` finds nothing | run after the final change: no output, exit 1 |
| Stream suites pass repeatedly | `repeat-runs.log`: 5/5 runs of the use-cases `chat/` and adapters `memory/` suites, and 15/16 runs of the app suite (see Unverified) |
| `pnpm code-check` exits 0 with no diagnostics | `code-check.log` (`exit=0`) |

Test counts: use-cases 235 → 239, adapters 128 → 129, app-web 46 → 46 (`baseline.log`,
`code-check.log`).

## Deviations

- **`apps/web/test/assistantFakes.ts` is unchanged.** Step 6.5 says to turn a fake that throws to
  fail a Reply into one that yields `failed`, but no fake there throws: the failure journey uses
  `createScriptedAssistant` with a `fail` step, which now yields `failed`. So the step is met by the
  adapter change, and `talking-to-the-assistant.test.tsx` passes.
- **`echoScript.test.ts` is unchanged.** It has no failure or abort cases, so nothing in it assumed
  a throw.
- **`AssistantError` is an `interface`**, not a `type`. Biome's `useConsistentTypeDefinitions` asks
  for that while it has one `kind`; it becomes a union type when a second `kind` arrives.
- **Ending `"threw"` is merged into `"failed"`** in `sendMessage`, since both lead to
  `replyFailedMessage` (D4).

## Unverified

- One file-level failure in the app suite: run 2 of 5 in `repeat-runs.log` reported
  "1 failed, no tests" before any test ran. Its output was not kept. 11 further runs with full logs
  all passed, and so did the app suite inside the final `code-check`. I could not tell whether it
  came from this change or from the machine (other worktrees were running browsers at the same
  time). No assertion failed.
- A failed Reply is not shown by hand in the running app: the echo Assistant never fails. It is
  covered by the app test and the driver script.
