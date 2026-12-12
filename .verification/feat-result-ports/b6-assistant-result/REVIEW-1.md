# Review 1: node b6-assistant-result (plan Part B, Step 6)

VERDICT: APPROVE

## Findings

No blockers and nothing to fix before merging. Two nits:

- **nit**: `packages/use-cases/chat/sendMessageStop.test.ts:36`, "Stops mid-Reply, keeping the
  text so far, when the Assistant ends quietly". The test cannot tell whether the Assistant ends
  quietly. `untilAborted` wins the race on the abort and returns `done` before the fake's
  `endOnAbort` settles, so the test would also pass if the fake called `never()`. That part of the
  contract can't be observed through `sendMessage`. The test still pins "Stopped, keeping the text"
  for a well-behaved Assistant, and it went red under `stop-decided-by-ending`. The plan's ask (an
  Assistant that ends quietly on abort) is met. A comment saying this would stop a later reader
  from expecting the test to catch a rejecting Assistant.
- **nit**: `packages/adapters/memory/scriptedAssistant.ts:192` (`play`). It returns before
  `parseSteps` when the signal has already aborted. An invalid script with a pre-aborted signal
  therefore ends quietly instead of rejecting, which my probe confirmed (`chunks: [], error:
  undefined`). The doc comment (`:250`) says an invalid script "rejects before anything is sent".
  This is not a regression: before this node, `throwIfAborted()` ran before `parseSteps` too, so
  the invalid script was never reported there either. It doesn't matter in practice.

## Deviations, judged

- **`"threw"` merged into `"failed"` in `Ending`**: accepted. Nothing visible to the User or in the
  events is lost. Before, `"threw"` mapped to `replyFailedMessage` and `"cutOff"` to
  `replyCutOffMessage`. Both mappings are unchanged, and a `failed` chunk now joins the
  `replyFailedMessage` path, as D4 asks. `Ending` is internal, and no event ever carried the
  difference. `outcomeOf` still checks `aborted` before `failed`, so Stopped wins.
- **`apps/web/test/assistantFakes.ts` unchanged**: accepted. None of its fakes throw. The failure
  journey uses `createScriptedAssistant` with a `fail` step, and `app-fail-finishes` shows that
  journey depends on the new `failed` chunk.
- **`echoScript.test.ts` unchanged**: accepted. It has no abort, reject or fail cases.
- **`AssistantError` as an `interface`**: accepted. Biome's rule requires it, and the shape
  matches D1.

## What I checked and found sound

- **Check command**: I ran `timeout 300 pnpm code-check` in the worktree: `exit=0`, no
  diagnostics. Test counts: use-cases 239, adapters 129, app-web 46, which match `SUMMARY.md`.
- **Scope**: the changed files match the DAG row. No `apps/web` change, which is justified above.
  The `index.ts` change only adds an export.
- **D1/D2 port**: `ReplyChunk` gains `failed` with `AssistantError` (`unavailable`, `detail`),
  declared next to the port and exported. The doc comment matches `ARCHITECTURE.md` "Ports and
  failures" (stream form) and ADR 0004.
- **D3**: a `failed` chunk before any other chunk gives no `replyStarted`. After `started` or a
  delta, the Reply has started and the open Part is closed (`partFinished`) before `replyFailed`.
  I probed this end to end through `sendMessage` and the real scripted Assistant, for
  `[fail]`, `[start, fail]` and `[say, fail]`.
- **Anything after `failed` is ignored**: `break` happens before `start()` and `parts.from`. The
  new mid-Reply test puts `" never shown"` and `finished` after `failed`, and went red under
  `failed-not-ending`.
- **Stopped wins after an abort**: `untilAborted` returns `done` once `signal.aborted`, so a
  `failed` chunk sent after the abort never reaches the loop. `outcomeOf` checks `aborted` first,
  as a second guard. Both new Stop tests pass. My probes gave Stopped for an abort during a
  `wait`, during a `hang` followed by a `fail` step, and on a delta followed by a `fail` step.
- **Scripted Assistant on every abort path**: I probed the raw stream, aborting:
  - on `started`;
  - on the first delta, with a `fail` step next;
  - on the last delta;
  - during a `hang`, with a `fail` step next;
  - during a `wait`, with a `fail` step next;
  - on the `failed` chunk itself.

  Every probe ended without rejecting. No chunk came after the abort: no `partFinished`,
  `finished` or `failed`. `sleep` and `hangUntilAborted` resolve, and the timing tests show they
  clear the timer and listener. An invalid script still rejects (D5). `git grep throwIfAborted
  packages/adapters` finds nothing.
- **Bug net and bug-path tests**: the `catch` stays, with a comment. The throwing cases in
  `sendMessageFailure.test.ts` are labelled as Chat's bug-path tests, and `rejectOnAbort` is
  documented as the bug path.
- **`untilAborted` risk**: "Stops promptly even when the Assistant ignores the signal" is
  unchanged. It times out under `untilAborted-race`, per `red-tests.md`.
- **Red tests**: I reproduced three in a scratch copy, and each went red as recorded:
  - `d3-start-on-failed`: 1 failed;
  - `play-ignores-abort`: the 2 named tests;
  - `hang-rejects`: the 2 named tests.
- **Flakiness**:
  - use-cases `chat/` and adapters `memory/`: 10 runs each, all green (121 and 62 tests).
  - Full app-web suite run alone: 8 of 8 green.
  - `talking-to-the-assistant.test.tsx` run alone: 8 of 8 green.

  I could not reproduce the implementer's single file-level failure. "1 failed, no tests" means
  the file failed to load before any test ran, which fits the known dynamic-import flake under
  load. I don't count it as a finding.
- **Manual steps**:
  - Step 1 (driver script): I ran it and got `exit=0` with the five sections as described.
  - Steps 2, 5 and 6: I ran them and got the stated results.
  - Steps 3–4: I ran `record.mjs` against the app on port 5217, with screenshots going to a
    scratch folder. It printed the expected checks and `done`, and the server is stopped.
  - All three screenshots in the evidence folder match their **Expect** lines.
- **Hand-off**: the b7 note (the only adapter `throw` is `parseSteps`) and the b8 notes (where the
  bug net is documented, and which tests are the bug-path tests) cover what those nodes need.
- **Evidence**: each claim in `SUMMARY.md` is backed by a file or a run I repeated. The "Unverified"
  section is honest.
