# Orchestrator acceptance: node `scripted-start`

Run by the orchestrator in `.worktrees/scripted-start`, after review 1 (APPROVE, two nits moved to
the plan's follow-ups).

## Manual test steps

1. Driver: PASS. `ALL OK`, `exit=0`. Explicit start at 2 ms; implied start at 200 ms just before
   `partStarted`; leading wait starts at 201 ms; leading hang Stopped at 200 ms with no `started`;
   say-nothing gives `started`, `finished` at 101 ms; two starts and start-after-text both throw
   "script is invalid" with no chunk; echoScript `started` at 301 ms, words 40 ms apart.
2. Verbose adapter tests: PASS. Every listed line ticked; `Tests  78 passed (78)`.
3. grep: PASS. `echoStartWaitMs = 300` exported and used by `echoScript`; `stopGuardMs = 400`.
4. red.py `start-twice-allowed`: PASS. `exit 1 restored identical`; `git status` unchanged; the log
   names "fails before sending anything when it starts twice".
5. code-check: PASS on the second run.
   - First run (`orchestrator-code-check-1-iframe-timeout.log`): exit 1. No test failed: the
     browser iframe for `scriptedAssistant.test.ts` did not become ready within 60 s while two
     reviewers ran browser suites in parallel, so 52 of 78 tests ran.
   - Second run on a quiet machine (`orchestrator-code-check-2.log`): exit 0, no diagnostics;
     adapters 78, the rest unchanged.

## Own break

`echoStartWaitMs = 300` → `0`. `echoScript > waits before it starts` went red. Restored from
backup; `cmp` identical.

## Diff

Read in full: `scriptedAssistant.ts`, `index.ts`, and the three test files. Matches Design §6 and
the recorded deviations.
