# Red tests: send-never-throws

Method, per break: copy `packages/use-cases/chat/sendMessage.ts` to a backup, apply the break, run
only the affected test file (`timeout 300 pnpm --filter @nanite/use-cases exec vitest run <file>`),
restore from the backup, and compare with `filecmp.cmp(..., shallow=False)` (byte-identical).

## Before the change

With the tests added and `sendMessage.ts` untouched, four of the five new tests were red and
"…mid-Part" was already green, as the plan predicts (`before-change.log`, exit=1, "4 failed | 13 passed").

## Breaks

| Test | Break (in `sendMessage.ts`) | Went red | Restored identical |
| --- | --- | --- | --- |
| "fails, not throws, when something goes wrong as the Reply starts" | B1: move `yield replyStarted` back above the `try` | yes: `Error: boom` at `generator.throw` | yes |
| "fails with the text so far, closing open Parts, when something goes wrong mid-Part" | B2: in the `catch`, rethrow instead of `ending = "threw"` | yes: `TypeError: The iterator does not provide a 'throw' method.` (the caller's throw escapes) | yes |
| "carries on, not throws, when something goes wrong as the Reply ends" | B3: remove the per-event `try` around the closing yields | yes: `Error: boom` | yes |
| "keeps how the Reply ended when something goes wrong after its ending" | B3 (same) | yes: `Error: boom` | yes |
| "Stops, not fails, when something goes wrong after the abort" | B4: swap the aborted and `"threw"` checks in `outcomeOf` | yes: received `replyFailed`, expected `replyStopped` | yes |

## Raw output (filtered to failures)

```
### B1 replyStarted above try
exit=1 restored_identical=True
     × fails, not throws, when something goes wrong as the Reply starts 2ms
      Tests  1 failed | 7 passed (8)
 ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: vitest run chat/sendMessageFailure.test.ts
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > fails, not throws, when something goes wrong as the Reply starts
Error: boom
     95|     const thrown = await generator.throw(new Error("boom"));
### B2 rethrow in catch
exit=1 restored_identical=True
     × fails mid-Reply with a message for the User, keeping the text so far 3ms
     × fails when the Assistant cannot start a Reply 1ms
     × fails, not Stops, on an AbortError the User did not ask for 0ms
     × fails, not throws, when something goes wrong as the Reply starts 0ms
     × fails with the text so far, closing open Parts, when something goes wrong mid-Part 0ms
      Tests  5 failed | 3 passed (8)
 ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: vitest run chat/sendMessageFailure.test.ts
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 5 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > fails mid-Reply with a message for the User, keeping the text so far
Error: ECONNRESET at Socket.onread (net.js:42)
     20|       throw new Error("ECONNRESET at Socket.onread (net.js:42)");
 FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > fails when the Assistant cannot start a Reply
Error: no service
     44|         throw new Error("no service");
 FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > fails, not Stops, on an AbortError the User did not ask for
AbortError: The operation timed out.
     59|       throw new DOMException("The operation timed out.", "AbortError");
 FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > fails, not throws, when something goes wrong as the Reply starts
Error: boom
     95|     const thrown = await generator.throw(new Error("boom"));
 FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > fails with the text so far, closing open Parts, when something goes wrong mid-Part
TypeError: The iterator does not provide a 'throw' method.
### B3 no per-event try on closing yields
exit=1 restored_identical=True
     × carries on, not throws, when something goes wrong as the Reply ends 5ms
     × keeps how the Reply ended when something goes wrong after its ending 0ms
      Tests  2 failed | 6 passed (8)
 ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: vitest run chat/sendMessageFailure.test.ts
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > carries on, not throws, when something goes wrong as the Reply ends
Error: boom
    139|     const thrown = await generator.throw(new Error("boom"));
 FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > keeps how the Reply ended when something goes wrong after its ending
Error: boom
    157|     const thrown = await generator.throw(new Error("boom"));
### B4 swap aborted and threw checks
exit=1 restored_identical=True
     × counts any error the Assistant throws after the abort as Stopped 4ms
     × Stops, not fails, when something goes wrong after the abort 1ms
      Tests  2 failed | 7 passed (9)
 ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: vitest run chat/sendMessageStop.test.ts
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  chat/sendMessageStop.test.ts > sendMessage Stop > counts any error the Assistant throws after the abort as Stopped
AssertionError: expected { type: 'replyFailed', …(3) } to strictly equal { type: 'replyStopped', …(2) }
- Expected
+ Received
+   "error": "The Assistant ran into a problem and could not finish its reply.",
-   "type": "replyStopped",
+   "type": "replyFailed",
 FAIL  chat/sendMessageStop.test.ts > sendMessage Stop > Stops, not fails, when something goes wrong after the abort
AssertionError: expected { value: { …(4) }, done: false } to strictly equal { done: false, value: { …(3) } }
- Expected
+ Received
+     "error": "The Assistant ran into a problem and could not finish its reply.",
-     "type": "replyStopped",
+     "type": "replyFailed",
    152|     const thrown = await generator.throw(new Error("boom"));
```

## Rerun after a type fix to the Stop test

`check:types` rejected `fakeAssistant(never)` (`never` is not a stream). The test now uses
`fakeAssistant(() => ({ [Symbol.asyncIterator]: () => ({ next: never }) }))`, a stream whose reads
never settle. B4 was re-applied against the fixed test:

```
### B4 swap aborted and threw checks (rerun after test fix)
exit=1 restored_identical=True
     × counts any error the Assistant throws after the abort as Stopped 4ms
     × Stops, not fails, when something goes wrong after the abort 1ms
      Tests  2 failed | 7 passed (9)
 ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL  Command failed with exit code 1: vitest run chat/sendMessageStop.test.ts
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  chat/sendMessageStop.test.ts > sendMessage Stop > counts any error the Assistant throws after the abort as Stopped
AssertionError: expected { type: 'replyFailed', …(3) } to strictly equal { type: 'replyStopped', …(2) }
- Expected
+ Received
+   "error": "The Assistant ran into a problem and could not finish its reply.",
-   "type": "replyStopped",
+   "type": "replyFailed",
 FAIL  chat/sendMessageStop.test.ts > sendMessage Stop > Stops, not fails, when something goes wrong after the abort
AssertionError: expected { value: { …(4) }, done: false } to strictly equal { done: false, value: { …(3) } }
- Expected
+ Received
+     "error": "The Assistant ran into a problem and could not finish its reply.",
-     "type": "replyStopped",
+     "type": "replyFailed",
    154|     const thrown = await generator.throw(new Error("boom"));
```
