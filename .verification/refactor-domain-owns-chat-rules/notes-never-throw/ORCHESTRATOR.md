# Orchestrator acceptance: notes-never-throw
## Step 1
exit=0
      Tests  5 passed (5)
## Step 2
exit=0
 Test Files  7 passed (7)
      Tests  49 passed (49)
## Step 3
0
## Step 4
exit=1
## Step 5
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
Error: boom
      Tests  1 failed | 4 passed (5)
restored

## Verdicts

- Step 1: PASS. Exit 0, 5 passed.
- Step 2: PASS. Exit 0, 7 files, 49 tests passed.
- Step 3: PASS. No output (0 lines).
- Step 4: PASS. No output, exit 1.
- Step 5: PASS. 1 failed and 4 passed with `Error: boom`, then `restored`.

## Own break

Changed `deleteNote`'s fallback from `false` to `true`. The `deleteNote` row of
`neverThrows.test.ts` went red. The file was restored and `cmp` confirmed it byte-identical.

## Diff

Read the whole diff of the four use-cases, `events.ts`, `reportingFailures.ts` and
`neverThrows.test.ts`. Every body moved unchanged into its private generator, each export delegates
through `reportingFailures`, and the docs match the plan. The reviewer's round-2 nit (the step 5
backup path depends on the session's scratchpad) is accepted as is: the step is optional and fails
loudly.
