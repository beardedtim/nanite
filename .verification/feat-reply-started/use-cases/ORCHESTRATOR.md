# Orchestrator acceptance: node `use-cases`

Run by the orchestrator in `.worktrees/use-cases`, after review 2 (APPROVE).

## Rename commit (c06e489)

Diff read: 13 lines in 8 files, every one only `replyStarted` → `replyRequested`.
`timeout 600 pnpm code-check`: exit 0; use-cases 133, components 34, adapters 67, widgets 39,
features 60, apps/web 33.

## Manual test steps

1. Driver: PASS. `ALL OK`, `exit=0`. Scenario 1 prints `(the Assistant sends started)` before
   `replyStarted`, phases `waiting → streaming`; scenario 2 yields `replyStarted` once, before the
   late `started`; scenario 3 prints `(the Assistant has been asked)`, `(the User presses Stop)`,
   `replyStopped`, and `replyStarted yielded 0 time(s)`.
2. Verbose use-case tests: PASS. Every listed line ticked; `Tests  166 passed (166)`.
3. grep: PASS. `events.ts` has `replyRequested` and `replyStarted`; `useConversationsState.ts`
   prints nothing; `ports.ts:12` has `| { readonly type: "started" }`.
4. Glossary: PASS. Reply "from the moment it is requested", then Waiting and Streaming with the
   expected _Avoid_ lists.
5. red.py bug 3: PASS. `red-3-started-before-any-chunk exit 1 restored identical`; `git status`
   unchanged; the log names "Stops a Waiting Reply without starting it".
6. code-check: PASS. exit 0, no diagnostics, use-cases 166 and the rest unchanged.

## Own break

`chatReducer.ts`: `replyRequested` built `phase: "streaming"` instead of `"waiting"`.
`chatReducer.test.ts > replyRequested > adds an empty, Waiting Reply and marks the Conversation
replying` went red (1 failed | 165 passed). Restored from backup; `cmp` identical.

## Diff

Read in full against c06e489: port, events, model, sendMessage, reducer, index, fixtures,
glossary. Every hunk matches the plan and the recorded deviations.
