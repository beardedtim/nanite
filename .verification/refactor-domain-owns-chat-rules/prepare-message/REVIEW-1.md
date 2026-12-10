# Review 1: prepare-message

VERDICT: CHANGES REQUESTED

The code matches the plan's target design. One should-fix remains: the evidence does not cover the
one guard the app still holds. The fix is to the evidence files only. No code change is needed.

## Findings

### should-fix: the `controllers` guard (two sends in one tick) has no evidence, and manual step 4 cannot reach it

`apps/web/src/state/useConversationsState.ts:74` (`if (controllers.has(id)) { return false; }`).

This is the only send rule left in the app. Plan Risk 3 says "Manual step 4 checks it", but step 4
(and `04-double-send.png`) cannot. Once Stop is showing, `Composer`'s
`canSend = state === "ready" && …` (`packages/widgets/composer/Composer.tsx:26`) blocks the second
Enter. Before Stop shows, `messageSent` has already been folded, so `prepareMessage` refuses with
`"replying"`. The guard is therefore never the thing that refuses.

Probe, in a scratch copy, with a component calling `useConversationsState(...).send("c1", …)` twice
in the same tick:

- As written: `[true, false]`, one User Message, one `assistant.reply` call, and a later send is
  accepted again. Correct.
- With the guard removed (`if (false && controllers.has(id))`), the probe gets `[true, true]`, but
  `talking-to-the-assistant.test.tsx` still passes 6/6. So no existing test or manual step would
  notice if the guard went away.

Failure scenario: a later refactor drops the guard as "duplicate of the domain rule" (the new comment
even says the rule is the domain's). Every check stays green. Two quick `send` calls (another feature
or a programmatic caller of `ConversationsStore.send`) would then start two Replies in one
Conversation.

The Definition of done forbids edits to `apps/web/test/*`, so fix the evidence, not the tests:

- Add the guard to SUMMARY's **Unverified**.
- In MANUAL step 4, say that it checks the Composer and the domain's `"replying"` refusal, not the
  store's synchronous guard.
- Optionally, keep an evidence-only probe run (its source and log in this folder) that shows
  `[true, false]`, and red under the break above.

### nit: `03-blank-kept.png` cannot show its claim, and step 3 never reaches `prepareMessage`

The screenshot shows an apparently empty Message box. Spaces are invisible, so it looks the same as
an empty Composer. The real evidence is `record-output.log` line 3 (`composer: "   "`).

Also, blank text leaves Send `aria-disabled` and `handleSend` returns early (`canSend` false), so
`store.send` is never called. Step 3 is a valid "nothing visible changed" check, but its **Expect**
(or **Not covered**) should say that the `"blank"` refusal itself is covered only by
`prepareMessage.test.ts`. Point the screenshot reference at `record-output.log` as well.

## Checked and sound

- **Plan and DAG row:** everything in the row is present.
  - `prepareMessage.ts` matches the target design verbatim: private `sendRefusal`, draw order
    message ID, message time, reply ID, reply time, and a `try`/`catch` that refuses as
    `"unavailable"`.
  - `sendMessage` takes `PreparedMessage` and returns `ReplyOutcome`. `SendMessagePorts` is
    `{ assistant, signal }`. Everything after `messageSent` is as send-never-throws left it, per
    its hand-off: the `try` starts at `replyStarted`, the abort check is inside it, `outcomeOf`
    checks abort before `"threw"`, and each closing yield has its own `try`.
  - `testChat.send()` prepares first and throws on a refusal.
  - `sendMessageCleanup.test.ts` uses `return({ state: "stopped" })`.
  - `index.ts` exports match the plan. `SendMessageInput` is gone and `replyFailedMessage` is still
    exported.
  - `drain.ts` matches the plan.
  - `archive` is untouched.
  - The GLOSSARY entry **Refused** and both ARCHITECTURE edits use the plan's wording, in the right
    places.
  - Nothing that belongs to `notes-pipe` was touched.
- **No stray `createdAt`:** `ReplyRef` is still `{ conversationId, messageId }`, and `createdAt` is
  set only on `replyStarted` (`sendMessage.ts:240`). No Part or ending event gains one.
- **`sendRefusal` is private:**
  `grep -rn sendRefusal packages apps .docs --include='*.ts' --include='*.tsx' --include='*.md'`
  finds only `prepareMessage.ts:10` and `:67`. It is not exported from the module or from
  `index.ts`.
- **The app has no event-type branching left:** the DoD grep
  `type ===|replyFailed|catch|watchedPorts|text\.trim` on `useConversationsState.ts` exits 1.
  - The app no longer imports `replyFailedMessage` or `SendMessagePorts`.
  - `send` is synchronous and returns `boolean`. `controllers.set` happens before `send` returns.
  - `.finally` deletes the controller only if it is still the same one.
  - There is no `catch`, so a use-case bug would surface as an unhandled rejection, as the plan
    intends.
- **Stop and failure still behave:** checked with the scratch probe at the store seam.
  - Stop: abort, then the Conversation is idle with a stopped Reply.
  - Failure: an Assistant that throws gives a failed Reply and an idle Conversation.
  - Broken `ids`: `send` returns `false` and no Message is added.
  - The app suite passes, including "says when a Reply fails…" and "Stops a Reply part way…".
- **Features, widgets, components and app tests:**
  `git diff --stat main -- packages/features packages/widgets packages/components apps/web/test`
  prints nothing.
- **Red checks:** I reproduced three `red-tests.md` rows in a scratch copy, and each failed as
  recorded.
  - Delete the `replying` check: "Refuses … in progress" fails.
  - Draw before the refusal check: "draws no ID…" fails (`expected 1 to be +0`), and so does
    "prepares…".
  - Rethrow instead of refusing: both "unavailable" tests fail.
  - The source was restored and `cmp`-identical afterwards.
- **Tests:** each `prepareMessage.test.ts` test would catch a real regression.
  - `countingIds` is a plain recording object, not a spy, as TESTING.md requires.
  - The counts add up: use-cases 125 − 7 + 10 = 128.
  - `vitest run chat/sendMessage` gives 4 files and 30 tests, as MANUAL step 6 says.
- **`pnpm code-check`:** `timeout 300 pnpm code-check` exits **0** in the worktree, with no
  diagnostics. The app has 33/33 tests.
- **Screenshots:** I opened all four.
  - `01` shows a finished echo and an empty box.
  - `02` shows "… word23" with "Stopped".
  - `03`: see the nit above.
  - `04` shows one long User Message, the Reply streaming with Stop, and "Second try" still in the
    box.
  - They match `record-output.log`.
- **HANDOFF.md:** it has what `notes-pipe` needs: `drain`'s signature and import, the order of the
  ARCHITECTURE paragraphs, and that the "Event flow" clause is already done.
- **Scratch copy:** deleted. The worktree is unchanged apart from this file.
