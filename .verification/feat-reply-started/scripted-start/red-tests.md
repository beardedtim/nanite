# Red tests: node `scripted-start`

Each bug was applied to `packages/adapters/memory/scriptedAssistant.ts` by `red.py` in this folder
(`python3 .verification/feat-reply-started/scripted-start/red.py [name]`, from the worktree root),
which backs the file up, runs the guard, restores it and compares it byte for byte with `filecmp`.
Every run printed `exit 1 restored identical`. Logs: `red-<name>.log`.

| Behaviour | Deliberate bug | Went red | Excerpt |
| --- | --- | --- | --- |
| Implied `started` just before the first text | `say` no longer calls `startReply` | 8 tests: every exact chunk list in `scriptedAssistant.test.ts` (says its text, chunkSize, consecutive says, fails after Partial, stops between deltas) and in `scriptedAssistantTiming.test.ts` (waits the scripted time, never finishes a hang, has not started during a wait) | `Tests 8 failed \| 70 passed (78)` |
| Implied `started` just before `finished` when nothing is said | the `startReply` before `finished` removed | `starts just before finishing, with no Part, when it says nothing` | `Tests 1 failed \| 77 passed (78)` |
| An explicit `start` sends `started` where it stands | the `start` branch in `playStep` does nothing | `starts where the script says, before anything else` (`[start, fail]` gave `[]`, not `[started]`) | `Tests 1 failed` |
| Rule: `start` at most once | `if (started)` → `if (started && false)` | `fails before sending anything when it starts twice` | `Tests 1 failed` |
| Rule: never `start` after text | `else if (said)` → `else if (said && false)` | `fails before sending anything when it starts after saying text` | `Tests 1 failed` |
| An empty `say` is not text for the rule | `"say" in step && step.say !== ""` → `"say" in step` | `accepts a start after a say with no text` | `Tests 1 failed` |
| An empty `say` does not start the Reply | `startReply` moved before the loop in `say` | `does not start on a say with no text` | `Tests 1 failed` |
| A leading `wait`/`hang`/`fail` is "not started yet" | `startReply` at the top of `play`, before any step | 13 tests, including `has not started during a wait before its first text`, `never starts during a hang before its first text`, `never starts when it fails before saying anything`, both invalid-script tests, `waits before it starts` | `Tests 13 failed \| 65 passed (78)` |
| `echoScript` pauses `echoStartWaitMs` before the start | `{ wait: startWaitMs }` → `{ wait: 0 }` | `echoScript > waits before it starts` | `Tests 1 failed` |
| `playStep` is exhaustive (`step satisfies never`) | the `hang` branch removed, so `hang` falls into `else` | `check:types` | `scriptedAssistant.ts(164,10): error TS1360: Type '{ hang: true; }' does not satisfy the expected type 'never'.` |

The driver script (`drive-script.mts`) also went red once: with the `startReply` before `finished`
removed by hand, scenario 5 printed `MISMATCH, expected: ["started","finished"]`, `1 FAILED` and
`exit=1` (`red-driver.log`). The source was restored and `cmp` against the backup printed nothing
(`restored identical`).
