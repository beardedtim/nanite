# Orchestrator acceptance: send-never-throws
## Step 1
exit=0
      Tests  4 passed | 4 skipped (8)
## Step 2
exit=0
      Tests  1 passed | 8 skipped (9)
## Step 3
exit=0
 Test Files  4 passed (4)
      Tests  37 passed (37)
## Step 4
0
0

## Verdicts

- Step 1: PASS. Exit 0, 4 passed (4 skipped by the `-t` filter).
- Step 2: PASS. Exit 0, 1 passed (8 skipped by the filter).
- Step 3: PASS. 4 files, 37 tests passed.
- Step 4: PASS. The first diff is empty (0 lines), and 0 existing test lines were removed.

## Own break

Replaced the per-event `try` around the closing yields with a bare `yield event`. "carries on, not
throws, when something goes wrong as the Reply ends" and "keeps how the Reply ended when something
goes wrong after its ending" went red (2 failed, 6 passed). The file was restored and `cmp` confirmed
it byte-identical.

## Diff

Read the whole diff of `sendMessage.ts` and both test files against the node's base (9d35fc3).
Every hunk matches plan step 3. The reviewer's nit (the doc doesn't say a `throw()` at
`messageSent` propagates) is passed on to `prepare-message`, which rewrites this doc comment.
