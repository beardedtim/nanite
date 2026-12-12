# Red tests: node b6-assistant-result

Each deliberate bug was applied by `b6-red.sh` (a scratch helper): back the file up, patch it, run
the named Vitest files, then restore from the backup and `cmp` it (the trap prints
"restored: byte-identical (cmp)"). After the last run, `git diff --stat` showed the same 10 files
and line counts as before the red runs, and the suites were green again.

| Behaviour | Bug | Test(s) that went red |
| --- | --- | --- |
| A `failed` chunk does not start the Reply (D3) | `d3-start-on-failed`: `yield* start()` moved above the `failed` check | `sendMessageFailure` "fails without starting the Reply when the Assistant reports a failure first" |
| A `failed` chunk ends the stream as a failed Reply, keeping the text so far | `failed-not-ending`: `break` → `continue` | both new `sendMessageFailure` `failed`-chunk tests |
| An abort ends in Stopped when the Assistant ends quietly (D2), and is decided by `signal` alone | `stop-decided-by-ending`: the `if (aborted)` check removed from `outcomeOf` | 12 Stop tests, including the new "…when the Assistant ends quietly", "…stream rejects on the abort", "…reports a failure after the abort", and `sendMessageStart` "Stops a Waiting Reply without starting it" (now quiet-ending) |
| `untilAborted` still Stops promptly when the Assistant ignores the signal (plan Risk) | `untilAborted-race`: `Promise.race([next, aborted])` → `Promise.race([next])` | "Stops promptly even when the Assistant ignores the signal" (times out) |
| Scripted `fail` yields a `failed` chunk, not a throw | `fail-throws`: put back `throw new Error(step.fail)` | 4 `scriptedAssistant.test.ts` fail tests ("expected Error: service down to be undefined") |
| Scripted `fail` ends the stream | `fail-goes-on`: `return true` → `return false` after the `failed` chunk | the same 4 tests (chunks after `failed`) |
| A `wait` ends the stream quietly on abort | `sleep-rejects`: `sleep` rejects with `signal.reason` on abort | timing "ends the stream during a wait at once…" ("promise rejected … instead of resolving") |
| A `hang` ends the stream quietly on abort | `hang-rejects`: `hangUntilAborted` rejects with `signal.reason` | timing "never starts during a hang…" and "never finishes a hang until the signal aborts, then ends the stream" |
| Nothing is streamed after an abort; already aborted says nothing | `play-ignores-abort`: `play` becomes `yield* playScript(...)` | "ends at once, saying nothing, when the signal has already aborted", "ends between deltas once the signal aborts, without rejecting" |
| Neither `partFinished` nor `finished` after an abort (guarded twice, so the bug removes both guards) | `goes-on-after-abort`: the `signal.aborted` checks removed from `playScript`'s loop and from `play` | "neither finishes the Part nor the Reply once the signal aborts", "ends between deltas…" |
| The app shows the failed-Reply message for a `failed` chunk | `app-fail-finishes`: scripted `fail` yields `finished` instead of `failed` | `talking-to-the-assistant` "says when a Reply fails, and lets the User send again" |

Not seen red on its own: none of the tests above. Two of the new Stop tests ("…stream rejects on
the abort", "…reports a failure after the abort") are guarded twice (by `untilAborted` and by
`outcomeOf`); they went red under `stop-decided-by-ending`.

## Raw output

```text

### d3-start-on-failed
bug in packages/use-cases/chat/sendMessage.ts:
285a286
>         yield* start();
287d287
<           // A failure is not the Assistant starting: no `replyStarted`.
291d290
<         yield* start();
     × fails without starting the Reply when the Assistant reports a failure first 6ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'messageSent', …(2) }, …(3) ] to strictly equal [ { type: 'messageSent', …(2) }, …(2) ]
 Test Files  1 failed (1)
      Tests  1 failed | 9 passed (10)
restored: byte-identical (cmp)

### failed-not-ending
bug in packages/use-cases/chat/sendMessage.ts:
289c289
<           break;
---
>           continue;
     × fails without starting the Reply when the Assistant reports a failure first 7ms
     × fails mid-Reply when the Assistant reports a failure, keeping the text so far 2ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'messageSent', …(2) }, …(3) ] to strictly equal [ { type: 'messageSent', …(2) }, …(2) ]
AssertionError: expected [ { type: 'messageSent', …(2) }, …(7) ] to strictly equal [ { type: 'messageSent', …(2) }, …(6) ]
 Test Files  1 failed (1)
      Tests  2 failed | 8 passed (10)
restored: byte-identical (cmp)

### stop-decided-by-ending
bug in packages/use-cases/chat/sendMessage.ts:
199,201d198
<   if (aborted) {
<     return { state: "stopped" };
<   }
     × Stops a Waiting Reply without starting it 5ms
     × Stops at once, without asking the Assistant, when already aborted 6ms
     × Stops mid-Reply, keeping the text so far, when the Assistant ends quietly 1ms
     × Stops, not fails, when the Assistant's stream rejects on the abort 1ms
     × Stops promptly even when the Assistant ignores the signal 1ms
     × counts any error the Assistant throws after the abort as Stopped 1ms
     × ignores chunks the Assistant sends after the abort 2ms
     × Stops, not fails, when the Assistant reports a failure after the abort 1ms
     × Stops, not fails, when something goes wrong after the abort 1ms
       × Stops after the next read instead of streaming on 2ms
       × records a Stopped Reply as Stopped even if it would finish next 1ms
       × drops a chunk that arrives in the same moment as the Stop 1ms
⎯⎯⎯⎯⎯⎯ Failed Tests 12 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'messageSent', …(2) }, …(2) ] to strictly equal [ { type: 'messageSent', …(2) }, …(2) ]
AssertionError: expected [ { type: 'messageSent', …(2) }, …(2) ] to strictly equal [ { type: 'messageSent', …(2) }, …(2) ]
AssertionError: expected [ Array(2) ] to strictly equal [ Array(2) ]
AssertionError: expected { type: 'replyFailed', …(3) } to strictly equal { type: 'replyStopped', …(2) }
AssertionError: expected { type: 'replyFailed', …(3) } to strictly equal { type: 'replyStopped', …(2) }
AssertionError: expected { type: 'replyFailed', …(3) } to strictly equal { type: 'replyStopped', …(2) }
AssertionError: expected { id: 'm-2', role: 'assistant', …(3) } to match object { …(2) }
restored: byte-identical (cmp)

### untilAborted-race
bug in packages/use-cases/chat/sendMessage.ts:
69c69
<           return Promise.race([next, aborted]).then(
---
>           return Promise.race([next]).then(
     × Stops promptly even when the Assistant ignores the signal 3009ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
TestTimeoutError: Test timed out in 3000ms.
 Test Files  1 failed (1)
      Tests  1 failed | 10 passed (11)
restored: byte-identical (cmp)

### fail-throws
bug in packages/adapters/memory/scriptedAssistant.ts:
150,154c150
<     yield {
<       type: "failed",
<       error: { kind: "unavailable", detail: step.fail },
<     };
<     return true;
---
>     throw new Error(step.fail);
     × fails with the scripted detail after what it said before, then ends 139ms
     × starts where the script says, before anything else 52ms
     × does not start on a say with no text 49ms
     × never starts when it fails before saying anything 50ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected Error: service down to be undefined
AssertionError: expected Error: service down to be undefined
AssertionError: expected Error: service down to be undefined
AssertionError: expected Error: service down to be undefined
 Test Files  1 failed | 4 passed (5)
      Tests  4 failed | 58 passed (62)
restored: byte-identical (cmp)

### fail-goes-on
bug in packages/adapters/memory/scriptedAssistant.ts:
154c154
<     return true;
---
>     return false;
     × fails with the scripted detail after what it said before, then ends 102ms
     × starts where the script says, before anything else 54ms
     × does not start on a say with no text 49ms
     × never starts when it fails before saying anything 50ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 4 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'started' }, …(6) ] to strictly equal [ { type: 'started' }, …(3) ]
AssertionError: expected [ { type: 'started' }, …(2) ] to strictly equal [ { type: 'started' }, …(1) ]
AssertionError: expected [ { type: 'failed', …(1) }, …(2) ] to strictly equal [ { type: 'failed', error: { …(2) } } ]
AssertionError: expected [ { type: 'failed', …(1) }, …(2) ] to strictly equal [ { type: 'failed', error: { …(2) } } ]
 Test Files  1 failed | 4 passed (5)
      Tests  4 failed | 58 passed (62)
restored: byte-identical (cmp)

### hang-rejects
bug in packages/adapters/memory/scriptedAssistant.ts:
74c74
<   return new Promise<void>((resolve) => {
---
>   return new Promise<void>((resolve, reject) => {
81c81
<       resolve();
---
>       reject(signal.reason);
     × never starts during a hang before its first text 139ms
     × never finishes a hang until the signal aborts, then ends the stream 72ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: promise rejected "DOMException{ stack: 'AbortError: si…' }" instead of resolving
AssertionError: promise rejected "DOMException{ stack: 'AbortError: si…' }" instead of resolving
 Test Files  1 failed | 4 passed (5)
      Tests  2 failed | 60 passed (62)
restored: byte-identical (cmp)

### play-ignores-abort
bug in packages/adapters/memory/scriptedAssistant.ts:
192,203c192
<   if (signal.aborted) {
<     return;
<   }
<   for await (const chunk of playScript(steps, signal)) {
<     if (signal.aborted) {
<       return;
<     }
<     yield chunk;
<     if (signal.aborted) {
<       return;
<     }
<   }
---
>   yield* playScript(steps, signal);
     × ends at once, saying nothing, when the signal has already aborted 115ms
     × ends between deltas once the signal aborts, without rejecting 69ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected [ { type: 'started' }, …(2) ] to strictly equal []
AssertionError: expected { …(2) } to strictly equal { done: true, value: undefined }
 Test Files  1 failed | 4 passed (5)
      Tests  2 failed | 60 passed (62)
restored: byte-identical (cmp)

### app-fail-finishes
bug in packages/adapters/memory/scriptedAssistant.ts:
150,153c150
<     yield {
<       type: "failed",
<       error: { kind: "unavailable", detail: step.fail },
<     };
---
>     yield { type: "finished" };
     × says when a Reply fails, and lets the User send again 15033ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 Test Files  1 failed (1)
      Tests  1 failed | 7 passed (8)
restored: byte-identical (cmp)

### sleep-rejects
bug in packages/adapters/memory/scriptedAssistant.ts:
53c53
<   return new Promise((resolve) => {
---
>   return new Promise((resolve, reject) => {
62c62
<       resolve();
---
>       reject(signal.reason);
     × ends the stream during a wait at once when the signal aborts, leaving nothing behind 117ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: promise rejected "DOMException{ stack: 'AbortError: si…' }" instead of resolving
 Test Files  1 failed | 4 passed (5)
      Tests  1 failed | 61 passed (62)
restored: byte-identical (cmp)

### goes-on-after-abort
bug in packages/adapters/memory/scriptedAssistant.ts:
173,175d172
<     if (signal.aborted) {
<       return;
<     }
196,198d192
<     if (signal.aborted) {
<       return;
<     }
200,202d193
<     if (signal.aborted) {
<       return;
<     }
     × ends between deltas once the signal aborts, without rejecting 114ms
     × neither finishes the Part nor the Reply once the signal aborts 59ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
AssertionError: expected { …(2) } to strictly equal { done: true, value: undefined }
AssertionError: expected [ { type: 'started' }, …(4) ] to strictly equal [ { type: 'started' }, …(2) ]
 Test Files  1 failed (1)
      Tests  2 failed | 17 passed (19)
restored: byte-identical (cmp)
```
