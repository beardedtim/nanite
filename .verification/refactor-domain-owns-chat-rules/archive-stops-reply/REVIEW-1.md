# Review 1: archive-stops-reply

VERDICT: APPROVE

## Findings

No blockers and nothing that should be fixed.

- nit: `MANUAL_TEST_STEPS.md` step 1 lists the five `archiving` tests in a different order from the one
  Vitest prints them in. Vitest prints "unarchives…" and "…it has not seen" before the two new tests.
  This only matters if someone expects the printed order to match. Every name in the list matches the
  real output exactly.
- nit: `MANUAL_TEST_STEPS.md` step 2 diffs against `9d35fc3`. That works only while this is the only
  merged node that touches `useConversationsState.ts`. Once `prepare-message` merges, the "only two
  changes" **Expect** no longer holds. This is fine for acceptance, which runs straight after this
  node merges.

## What I checked and found sound

- **Scope against the DAG row and plan steps 1 and 2.** The diff touches exactly the five files in the
  row. The `stoppingReply` helper, the `conversationArchived` case, the reducer header comment, the
  `archiveConversation` doc comment, the reordered `archive` with its comment and JSDoc, and the
  **Archived** and **Stopped** glossary entries all match the plan's target design word for word.
  Nothing from another node is included. `send`, `run`, `watchedPorts` and the hook header comment
  are untouched and left for `prepare-message`. The Deviations note (one evidence folder per node,
  steps 1 and 2 merged into this node) is followed, and nothing in this node blocks the later nodes.
- **Architecture.** The rule now lives in the use-cases reducer, and the app only aborts the stream.
  `stoppingReply` is private and sits above the first export (`useExportsLast`). No new imports
  cross a layer.
- **Correctness.** I traced these cases:
  - Archive before `messageSent` or `replyStarted` has been folded. `adding` refuses both, and the
    later `replyStopped` names an unknown Message, so it is ignored. This matches the behaviour
    before the change.
  - Archive, then Unarchive while the generator is still running. Late Parts and the ending are
    ignored because the Reply is no longer `replying`, and `controllers.has` still refuses a second
    send until `run`'s `finally` runs.
  - Archiving twice. The second Archive leaves the Conversation idle and archived, and Reply
    outcomes that have already ended are kept.

  Folding before `stop` is safe, because `stop` only calls `abort()` and folds nothing itself.
- **Tests.** I reproduced both breaks in `red-tests.md` in a scratch copy, and both matched the
  recorded output: the first gave 1 failed of 22, the second 2 failed of 22. I also tried a third
  break of my own, removing `status: "idle"` from the case. Both "Stops…" tests went red, so the
  status change is covered too.
- **`pnpm code-check`.** I ran `timeout 300 pnpm code-check` in the worktree and it exited 0 with no
  diagnostics. `@nanite/use-cases` has 120 tests, which matches `SUMMARY.md`.
- **Manual steps.** I ran steps 1 to 3 as written. Step 1 gave exit 0 and 22 passed, with all five
  names present. Step 2 showed one file changed, 3 insertions and 2 deletions, with the content as
  described. Step 3 printed two lines and exited 0. The feature branch head is `9d35fc3`.
- **Hand-off.** `HANDOFF.md` tells `prepare-message` to keep `archive`, its JSDoc and the glossary
  entries, and to add **Refused** after **Message**. That is what the later node needs.
- **Summary and evidence.** Every claim in `SUMMARY.md` is backed by an evidence file. The missing
  app-level test is listed under **Unverified**, as the plan asks. There are no screenshots, and none
  were expected, because no screen exposes Archive.
- I found no stale comments elsewhere that still say the app Stops first.
