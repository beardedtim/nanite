# Red tests: step 2 (scripted Assistant)

Each bug was applied to `packages/adapters/memory/scriptedAssistant.ts` alone, the named test run, then the file restored from a backup.

## chunkSize ignored: RED

- Bug: chunksOf: `size === undefined ||` -> `true ||`
- Test: `memory/scriptedAssistant.test.ts` -t "splits text into deltas"

```
      Tests  1 failed | 8 skipped (9)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistant.test.ts > createScriptedAssistant > splits text into deltas of chunkSize characters
AssertionError: expected [ { type: 'partStarted', …(1) }, …(3) ] to strictly equal [ { type: 'partStarted', …(1) }, …(6) ]
  - .vitest/attachments/failure-screenshots/scriptedAssistant.test.ts/chromium-createScriptedAssistant---splits-text-into-deltas-of-chunkSize-characters.png
[32m- Expected[39m
[31m+ Received[39m
[32m-     "text": "Hel",[39m
[32m-     "type": "textDelta",[39m
[32m-   },[39m
[32m-   {[39m
[32m-     "text": "lo ",[39m
[32m-     "type": "textDelta",[39m
[32m-   },[39m
```

## one Part across says: RED

- Bug: say(): reset `reply.partOpen = false` at the start of each say
- Test: `memory/scriptedAssistant.test.ts` -t "consecutive says"

```
      Tests  1 failed | 8 skipped (9)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistant.test.ts > createScriptedAssistant > streams consecutive says into the same Part
AssertionError: expected [ { type: 'partStarted', …(1) }, …(6) ] to strictly equal [ { type: 'partStarted', …(1) }, …(5) ]
  - .vitest/attachments/failure-screenshots/scriptedAssistant.test.ts/chromium-createScriptedAssistant---streams-consecutive-says-into-the-same-Part.png
[32m- Expected[39m
[31m+ Received[39m
[31m+     "kind": "text",[39m
[31m+     "type": "partStarted",[39m
[31m+   },[39m
[31m+   {[39m
```

## empty text says nothing: RED

- Bug: chunksOf: `text === "" ? [] : [text]` -> `[text]`
- Test: `memory/scriptedAssistant.test.ts` -t "says nothing"

```
      Tests  1 failed | 1 passed | 7 skipped (9)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistant.test.ts > createScriptedAssistant > finishes with no Part when it says nothing
AssertionError: expected { chunks: [ { …(2) }, …(3) ], …(1) } to strictly equal { …(2) }
  - .vitest/attachments/failure-screenshots/scriptedAssistant.test.ts/chromium-createScriptedAssistant---finishes-with-no-Part-when-it-says-nothing.png
[32m- Expected[39m
[31m+ Received[39m
[31m+       "kind": "text",[39m
[31m+       "type": "partStarted",[39m
[31m+     },[39m
[31m+     {[39m
[31m+       "text": "",[39m
[31m+       "type": "textDelta",[39m
[31m+     },[39m
```

## fail throws: RED

- Bug: playStep: `fail` step does nothing
- Test: `memory/scriptedAssistant.test.ts` -t "fails with the scripted"

```
      Tests  1 failed | 8 skipped (9)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistant.test.ts > createScriptedAssistant > fails with the scripted message after what it said before
AssertionError: expected [ { type: 'partStarted', …(1) }, …(4) ] to strictly equal [ { type: 'partStarted', …(1) }, …(1) ]
  - .vitest/attachments/failure-screenshots/scriptedAssistant.test.ts/chromium-createScriptedAssistant---fails-with-the-scripted-message-after-what-it-said-before.png
[32m- Expected[39m
[31m+ Received[39m
[31m+   {[39m
[31m+     "text": "never said",[39m
[31m+     "type": "textDelta",[39m
[31m+   },[39m
[31m+   {[39m
[31m+     "type": "partFinished",[39m
[31m+   },[39m
```

## invalid step rejected: RED

- Bug: parseSteps: skip validation
- Test: `memory/scriptedAssistant.test.ts` -t "step is invalid"

```
      Tests  1 failed | 8 skipped (9)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistant.test.ts > createScriptedAssistant > fails before saying anything when a step is invalid
AssertionError: expected [ { type: 'partStarted', …(1) }, …(1) ] to strictly equal []
  - .vitest/attachments/failure-screenshots/scriptedAssistant.test.ts/chromium-createScriptedAssistant---fails-before-saying-anything-when-a-step-is-invalid.png
[32m- Expected[39m
[31m+ Received[39m
[32m- [][39m
[31m+ [[39m
[31m+   {[39m
[31m+     "kind": "text",[39m
[31m+     "type": "partStarted",[39m
[31m+   },[39m
[31m+   {[39m
```

## script gets the messages: RED

- Bug: reply: pass [] to the script
- Test: `memory/scriptedAssistant.test.ts` -t "gives the script"

```
      Tests  1 failed | 8 skipped (9)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistant.test.ts > createScriptedAssistant > gives the script the Conversation it is replying to
AssertionError: expected [ [] ] to strictly equal [ [ { id: 'm-1', …(3) } ] ]
  - .vitest/attachments/failure-screenshots/scriptedAssistant.test.ts/chromium-createScriptedAssistant---gives-the-script-the-Conversation-it-is-replying-to.png
[32m- Expected[39m
[31m+ Received[39m
[32m-   [[39m
[32m-     {[39m
[32m-       "createdAt": "2026-12-09T10:00:00.000Z",[39m
[32m-       "id": "m-1",[39m
[32m-       "parts": [[39m
[32m-         {[39m
[32m-           "kind": "text",[39m
```

## already aborted: RED

- Bug: play: drop the opening throwIfAborted
- Test: `memory/scriptedAssistant.test.ts` -t "already aborted"

```
      Tests  1 failed | 8 skipped (9)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistant.test.ts > createScriptedAssistant > says nothing when the signal has already aborted
AssertionError: expected [ { type: 'partStarted', …(1) } ] to strictly equal []
  - .vitest/attachments/failure-screenshots/scriptedAssistant.test.ts/chromium-createScriptedAssistant---says-nothing-when-the-signal-has-already-aborted.png
[32m- Expected[39m
[31m+ Received[39m
[32m- [][39m
[31m+ [[39m
[31m+   {[39m
[31m+     "kind": "text",[39m
[31m+     "type": "partStarted",[39m
[31m+   },[39m
[31m+ ][39m
```

## abort between deltas: RED

- Bug: emit: drop throwIfAborted after yield
- Test: `memory/scriptedAssistant.test.ts` -t "between deltas"

```
      Tests  1 failed | 8 skipped (9)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistant.test.ts > createScriptedAssistant > stops between deltas once the signal aborts
AssertionError: promise resolved "{ …(2) }" instead of rejecting
  - .vitest/attachments/failure-screenshots/scriptedAssistant.test.ts/chromium-createScriptedAssistant---stops-between-deltas-once-the-signal-aborts.png
[32m- Expected[39m
[31m+ Received[39m
[32m- Error {[39m
[32m-   "message": "rejected promise",[39m
[31m+ {[39m
[31m+   "done": false,[39m
[31m+   "value": {[39m
[31m+     "text": "b",[39m
[31m+     "type": "textDelta",[39m
```

## wait waits: RED

- Bug: sleep: setTimeout(..., ms) -> setTimeout(..., 0)
- Test: `memory/scriptedAssistantTiming.test.ts` -t "waits the scripted"

```
      Tests  1 failed | 2 skipped (3)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistantTiming.test.ts > createScriptedAssistant timing > waits the scripted time before saying more
AssertionError: expected true to be false // Object.is equality
  - .vitest/attachments/failure-screenshots/scriptedAssistantTiming.test.ts/chromium-createScriptedAssistant-timing---waits-the-scripted-time-before-saying-more.png
[32m- Expected[39m
[31m+ Received[39m
[32m- false[39m
[31m+ true[39m
     77|     await vi.advanceTimersByTimeAsync(pause - 1);
```

## wait cleans up its listener: RED

- Bug: sleep: timer callback no longer removes the abort listener
- Test: `memory/scriptedAssistantTiming.test.ts` -t "waits the scripted"

```
      Tests  1 failed | 2 skipped (3)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistantTiming.test.ts > createScriptedAssistant timing > waits the scripted time before saying more
AssertionError: expected 1 to be +0 // Object.is equality
  - .vitest/attachments/failure-screenshots/scriptedAssistantTiming.test.ts/chromium-createScriptedAssistant-timing---waits-the-scripted-time-before-saying-more.png
[32m- Expected[39m
[31m+ Received[39m
[32m- 0[39m
[31m+ 1[39m
```

## abort during wait clears timer: RED

- Bug: sleep: onAbort no longer clears the timer
- Test: `memory/scriptedAssistantTiming.test.ts` -t "ends a wait"

```
      Tests  1 failed | 2 skipped (3)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistantTiming.test.ts > createScriptedAssistant timing > ends a wait at once when the signal aborts, leaving nothing behind
AssertionError: expected 1 to be +0 // Object.is equality
  - .vitest/attachments/failure-screenshots/scriptedAssistantTiming.test.ts/chromium-createScriptedAssistant-timing---ends-a-wait-at-once-when-the-signal-aborts--leaving-nothing-behind.png
[32m- Expected[39m
[31m+ Received[39m
[32m- 0[39m
[31m+ 1[39m
```

## abort during wait ends it: RED

- Bug: sleep: onAbort no longer rejects (wait ignores abort)
- Test: `memory/scriptedAssistantTiming.test.ts` -t "ends a wait"

```
      Tests  1 failed | 2 skipped (3)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistantTiming.test.ts > createScriptedAssistant timing > ends a wait at once when the signal aborts, leaving nothing behind
TestTimeoutError: Test timed out in 15000ms.
  - .vitest/attachments/failure-screenshots/scriptedAssistantTiming.test.ts/chromium-createScriptedAssistant-timing---ends-a-wait-at-once-when-the-signal-aborts--leaving-nothing-behind.png
```

## hang never finishes: RED

- Bug: hangUntilAborted resolves at once
- Test: `memory/scriptedAssistantTiming.test.ts` -t "never finishes a hang"

```
      Tests  1 failed | 2 skipped (3)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistantTiming.test.ts > createScriptedAssistant timing > never finishes a hang until the signal aborts
AssertionError: expected true to be false // Object.is equality
  - .vitest/attachments/failure-screenshots/scriptedAssistantTiming.test.ts/chromium-createScriptedAssistant-timing---never-finishes-a-hang-until-the-signal-aborts.png
[32m- Expected[39m
[31m+ Received[39m
[32m- false[39m
[31m+ true[39m
```

## hang cleans up its listener: RED

- Bug: hangUntilAborted: onAbort no longer removes itself
- Test: `memory/scriptedAssistantTiming.test.ts` -t "never finishes a hang"

```
      Tests  1 failed | 2 skipped (3)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistantTiming.test.ts > createScriptedAssistant timing > never finishes a hang until the signal aborts
AssertionError: expected 1 to be +0 // Object.is equality
  - .vitest/attachments/failure-screenshots/scriptedAssistantTiming.test.ts/chromium-createScriptedAssistant-timing---never-finishes-a-hang-until-the-signal-aborts.png
[32m- Expected[39m
[31m+ Received[39m
[32m- 0[39m
[31m+ 1[39m
```

## echo keeps whitespace: RED

- Bug: wordStart regex -> /\s+/u (drops whitespace)
- Test: `memory/echoScript.test.ts` -t "word by word"

```
      Tests  1 failed | 1 skipped (2)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/echoScript.test.ts > echoScript > streams the User's last Message back word by word
AssertionError: expected [ { type: 'partStarted', …(1) }, …(5) ] to strictly equal [ { type: 'partStarted', …(1) }, …(5) ]
  - .vitest/attachments/failure-screenshots/echoScript.test.ts/chromium-echoScript---streams-the-User-s-last-Message-back-word-by-word.png
[32m- Expected[39m
[31m+ Received[39m
[32m-     "text": "Hello  ",[39m
[31m+     "text": "Hello",[39m
[32m-     "text": "**big**[39m
[32m- ",[39m
[31m+     "text": "**big**",[39m
```

## echo uses the LAST User Message: RED

- Bug: lastUserText: findLast -> find
- Test: `memory/echoScript.test.ts` -t "word by word"

```
      Tests  1 failed | 1 skipped (2)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/echoScript.test.ts > echoScript > streams the User's last Message back word by word
AssertionError: expected [ { type: 'partStarted', …(1) }, …(4) ] to strictly equal [ { type: 'partStarted', …(1) }, …(5) ]
  - .vitest/attachments/failure-screenshots/echoScript.test.ts/chromium-echoScript---streams-the-User-s-last-Message-back-word-by-word.png
[32m- Expected[39m
[31m+ Received[39m
[32m-     "text": "Hello  ",[39m
[32m-     "type": "textDelta",[39m
[32m-   },[39m
[32m-   {[39m
[32m-     "text": "**big**[39m
[32m- ",[39m
[31m+     "text": "First ",[39m
```

## echo waits between words: RED

- Bug: echoScript = echoScriptWith(0)
- Test: `memory/echoScript.test.ts` -t "waits between words"

```
      Tests  1 failed | 1 skipped (2)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/echoScript.test.ts > echoScript > waits between words
AssertionError: expected true to be false // Object.is equality
  - .vitest/attachments/failure-screenshots/echoScript.test.ts/chromium-echoScript---waits-between-words.png
[32m- Expected[39m
[31m+ Received[39m
[32m- false[39m
[31m+ true[39m
     82|     await vi.advanceTimersByTimeAsync(echoWaitMs - 1);
```

Restoration: source byte-identical to the backup after the run: True. The file is untracked, so `git status --short` for it shows only `??`.

# Review round 1 additions

## abort between a wait and a following hang: RED

- Bug: hangUntilAborted: drop the `signal.aborted` guard
- Test: `memory/scriptedAssistantTiming.test.ts` -t "hang that starts after"

```
      Tests  1 failed | 4 skipped (5)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistantTiming.test.ts > createScriptedAssistant timing > ends a hang that starts after an abort landing as a wait ends
AssertionError: expected false to be true // Object.is equality
```

## abort between a wait and a following wait: RED

- Bug: sleep: drop the `signal.aborted` guard
- Test: `memory/scriptedAssistantTiming.test.ts` -t "wait that starts after"

```
      Tests  1 failed | 4 skipped (5)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistantTiming.test.ts > createScriptedAssistant timing > ends a wait that starts after an abort landing as a wait ends
AssertionError: expected false to be true // Object.is equality
```

## wait capped at 2^31 - 1 ms: RED

- Bug: schema: drop `.max(2_147_483_647)` from `wait`
- Test: `memory/scriptedAssistant.test.ts` -t "longer than a timer"

```
      Tests  1 failed | 9 skipped (10)
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
 FAIL  |chromium| memory/scriptedAssistant.test.ts > createScriptedAssistant > refuses a wait longer than a timer can last
AssertionError: expected [ { type: 'finished' } ] to strictly equal []
    125|     expect((error as Error).message).toMatch(scriptIsInvalid);
```

Restoration (round 1): source byte-identical to the backup after the run: True.

Re-checked after naming the limit `longestWaitMs`: dropping `.max(longestWaitMs)` turns "refuses a wait longer than a timer can last" red again; source restored (`cmp` identical).
