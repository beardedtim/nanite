# Manual test steps: Reply requested, started, and its Waiting/Streaming phase (node `use-cases`)

This node changes only the domain (`@nanite/use-cases`) and test fixtures, so there is nothing to see in
the browser yet: the Transcript still renders as before. It is tested by a script that drives the real
`prepareMessage`, `sendMessage` and `chatReducer` from the package's entry, plus the package's tests.

Run every command from the root of the checkout that holds this node's work
(`.worktrees/use-cases`, or the feature branch once merged). No dev server or Docker is needed.

## Setup

```sh
pnpm install
```

## Steps

1. `pnpm --dir services/api exec tsx "$PWD/.verification/feat-reply-started/use-cases/drive-reply.mts"; echo "exit=$?"`
   (`tsx` is borrowed from `services/api` only as a runner; the script imports
   `packages/use-cases/index.ts` by path.)
   **Expect:** `exit=0`, the last result line `ALL OK`, and three scenarios, each ending `OK`:
   - **Scenario 1** (the Assistant sends `started` after 200 ms, then text): the event column reads
     `messageSent`, `replyRequested`, `replyStarted`, `partStarted`, `textDelta`, `textDelta`,
     `partFinished`, `replyFinished`. The `replyRequested` line shows `Reply replying/waiting, text ""`.
     Then `(the Assistant sends started)` is printed, and only after it the `replyStarted` line, which shows `Reply replying/streaming, text ""`, and the last line shows
     `Reply finished, text "Hi there"`. Then `phases: waiting → streaming` and
     `replyStarted yielded 1 time(s)`.
   - **Scenario 2** (no `started` chunk; text first, then a late `started`): the same
     `replyRequested → replyStarted → partStarted …` order. `replyStarted yielded 1 time(s)`: the late
     `started` is ignored. `phases: waiting → streaming`.
   - **Scenario 3** (the User presses Stop while the Reply is Waiting, after the Assistant has been
     asked): `messageSent`, `replyRequested` (`Reply replying/waiting`), `(the Assistant has been asked)`,
     `(the User presses Stop)`, `replyStopped` (`Reply stopped, text ""`). No `replyStarted` line
     anywhere: `phases: waiting`, `replyStarted yielded 0 time(s)`.
   (log: `manual-run.log`. Under bug 3, a `replyStarted` yielded as soon as the Assistant is asked,
   this command prints `MISMATCH` for scenario 3 and exits 1, and in scenario 1 `replyStarted` comes
   before `(the Assistant sends started)`: `red-3-driver.log`.)
2. `pnpm --filter @nanite/use-cases exec vitest run --reporter=verbose 2>&1 | grep -E "sendMessage start|a Reply's phase|Reply in progress|Tests "`
   **Expect:** every listed line has a tick: the `sendMessage start >` tests (`started` before any
   Part, start reported at once, a throw at the start fails the Reply, a second `started` ignored,
   implied start on the first Part chunk / on `finished` / on an unknown chunk / on a Part of an unknown
   kind, Stop / throw / empty stream while Waiting with no `replyStarted`), the
   `chatReducer: a Reply's phase >` tests, and `conversationSchema > accepts a Reply in progress that is
   waiting|streaming` and `rejects a Reply in progress without a phase|in a phase it does not know`.
   The last line is `Tests  166 passed (166)`. (log: `code-check.log`, `packages/use-cases test:` lines)
3. `grep -rn "replyStarted" packages/use-cases/chat/events.ts packages/use-cases/chat/ports.ts apps/web/src/state/useConversationsState.ts; grep -n '"started"' packages/use-cases/chat/ports.ts`
   **Expect:** `events.ts` holds both `"replyRequested"` (from the rename commit) and the new
   `"replyStarted"`; `useConversationsState.ts` prints nothing (its comments name `replyRequested`);
   `ports.ts` has `| { readonly type: "started" }` in `ReplyChunk`.
4. `sed -n '/^\*\*Reply\*\*/,/^\*\*Tool\*\*/p' .docs/GLOSSARY.md`
   **Expect:** **Reply** reads "from the moment it is requested until …" and names the two phases;
   new entries **Waiting** (_Avoid_: Pending, queued, connecting) and **Streaming** (_Avoid_: Generating)
   follow it.
5. Optional, to see a guard go red: `python3 .verification/feat-reply-started/use-cases/red.py red-3-started-before-any-chunk && git status --short packages/use-cases`
   **Expect:** `red-3-started-before-any-chunk exit 1 restored identical`, and `red-3-…log` in this
   folder lists `Stops a Waiting Reply without starting it` among the failures. `git status` shows the
   same files as before the command (the source is restored).
6. `timeout 600 pnpm code-check; echo "exit=$?"`
   **Expect:** `exit=0`, no warnings. Test counts: use-cases 166, components 34, adapters 67,
   widgets 39, features 60, apps/web 33. (log: `code-check.log`)

## Not covered

- Anything on screen. The Transcript still shows "Assistant is replying…" and the cursor for both
  phases; showing "Dialing the Assistant…" while Waiting is node `transcript-phases`.
- The scripted Assistant sending `started` and the echo's pause before the start (node `scripted-start`).
  Today it sends no `started`; the Reply starts on its first chunk instead.
- App journeys (node `app-journeys`).
