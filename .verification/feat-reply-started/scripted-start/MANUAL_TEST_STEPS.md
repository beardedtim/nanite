# Manual test steps: the scripted Assistant starts its Reply (node `scripted-start`)

This node changes only `@nanite/adapters` (the scripted Assistant and `echoScript`). Nothing new is
visible in the browser until node `transcript-phases` shows the Waiting phase, so it is tested by a
script that plays real scripts through `createScriptedAssistant` from the package's entry, plus the
package's tests.

Run every command from the root of the checkout that holds this node's work
(`.worktrees/scripted-start`, or the feature branch once merged). No dev server or Docker is needed.

## Setup

```sh
pnpm install
```

## Steps

1. `pnpm --dir services/api exec tsx "$PWD/.verification/feat-reply-started/scripted-start/drive-script.mts"; echo "exit=$?"`
   (`tsx` is borrowed from `services/api` only as a runner.)
   **Expect:** `exit=0`, the last result line `ALL OK`, and eight scripts each ending `OK`. Each chunk
   line starts with the milliseconds since the Reply was asked for:
   - **1** `[start, wait 200, say "Hi"]`: `started` at about 1 ms, then `partStarted`, `textDelta "Hi"`,
     `partFinished`, `finished` at about 200 ms.
   - **2** `[say "", wait 200, say "Hi"]`: no chunk until about 200 ms, then `started` just before
     `partStarted` (the empty `say` sends nothing and does not start the Reply).
   - **3** `[wait 200, say "Hi"]`: nothing for about 200 ms, then `started`, `partStarted`, ….
   - **4** `[hang, say "Hi"]`: `(Stop: the signal aborts)` at about 200 ms, then `threw: stopped`.
     No `started` line.
   - **5** `[wait 100]`: `started` then `finished`, both at about 100 ms.
   - **6** `[start, start, say "Hi"]`: only `threw: The Assistant's script is invalid: | ✖ The Reply
     can start only once | → at [1]`. No chunk before it.
   - **7** `[say "Hi", start]`: only `threw: … The Reply starts by itself when it first says something
     | → at [1]`. No chunk before it.
   - **8** `echoScript`, what the web app uses: its script line shows `{"wait":300},{"start":true}`
     first; `started` arrives at about 300 ms, then `partStarted` and `textDelta "Hello "` at once,
     `"big "` about 40 ms later, `"world"` about 40 ms after that, then `partFinished`, `finished`.
   (log: `manual-run.log`. With the start before `finished` removed, script 5 prints `MISMATCH` and
   the command exits 1: `red-driver.log`.)
2. `pnpm --filter @nanite/adapters exec vitest run --project browser --reporter=verbose 2>&1 | grep -E "start|echoScript|Tests "`
   **Expect:** every listed line has a tick, including the `createScriptedAssistant start >` tests
   (starts where the script says; starts once, then says its text; starts and says nothing; does not
   start on an empty say; never starts when it fails first; accepts a start after an empty say; fails
   before sending anything when it starts twice / after text), the timing tests `has not started
   during a wait before its first text` and `never starts during a hang before its first text`, and
   `echoScript > waits before it starts`. The last line is `Tests  78 passed (78)`.
3. `grep -n "echoStartWaitMs" packages/adapters/index.ts packages/adapters/memory/scriptedAssistant.ts; grep -n "stopGuardMs =" packages/widgets/composer/stopGuard.ts`
   **Expect:** `index.ts` exports `echoStartWaitMs`; `scriptedAssistant.ts` sets it to `300` and
   `echoScript` uses it; the Stop guard is `400`, so the echo's pause is below it.
4. Optional, to see a guard go red: `python3 .verification/feat-reply-started/scripted-start/red.py start-twice-allowed && git status --short packages/adapters`
   **Expect:** `start-twice-allowed exit 1 restored identical`, and
   `red-start-twice-allowed.log` lists `fails before sending anything when it starts twice` as failed.
   `git status` shows the same files as before the command.
5. `timeout 600 pnpm code-check; echo "exit=$?"`
   **Expect:** `exit=0`, no warnings. Test counts: use-cases 166, components 34, adapters 78,
   widgets 39, features 60, apps/web 33. (log: `code-check.log`)

## Not covered

- Anything on screen. The web app now waits about 300 ms before the echo starts, but the Transcript
  shows that phase only after node `transcript-phases`.
- Stop while Waiting in the running app: the 300 ms pause is shorter than Stop's guard, so it can't
  be done by hand there. App tests cover it (node `app-journeys`).
