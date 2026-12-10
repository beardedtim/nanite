# Manual test steps: the notes use-cases never throw

No UI changes in this node. The steps run the real use-case code through Vitest.

## Setup

```sh
cd <worktree or checkout of refactor/domain-owns-chat-rules>
pnpm install
```

## Steps

1. Run `timeout 300 pnpm --filter @nanite/use-cases exec vitest run notes/neverThrows.test.ts`
   **Expect:** exit code 0 and `Tests  5 passed (5)`: one "reports a failure instead of throwing…"
   test each for `loadNotes`, `createNote`, `updateNote`, `deleteNote`, plus
   `reportingFailures > keeps its fallback when something goes wrong after the failure is reported`.
2. Run `timeout 300 pnpm --filter @nanite/use-cases exec vitest run notes/`
   **Expect:** exit code 0 and `Tests  49 passed (49)` across 7 files (the 44 existing notes tests,
   unchanged, plus the 5 new ones).
3. Run `git diff --stat refactor/domain-owns-chat-rules -- 'packages/use-cases/notes/*.test.ts'`
   **Expect:** no output (no existing notes test changed; `neverThrows.test.ts` is new and untracked
   until committed, so it is not listed).
4. Run `grep -n reportingFailures packages/use-cases/index.ts`
   **Expect:** no output and exit code 1 (`reportingFailures` is not exported from the package).
5. Optional break check, undone from a backup (do not use `git checkout`: it would also discard
   this node's uncommitted change to the file). Run these commands from the repo root:
   ```sh
   cp packages/use-cases/notes/loadNotes.ts /tmp/claude-1000/s/836289990101/scratchpad/loadNotes.bak
   sed -i 's/return yield\* reportingFailures(loading(ports), undefined);/return yield* loading(ports);/' packages/use-cases/notes/loadNotes.ts
   timeout 300 pnpm --filter @nanite/use-cases exec vitest run notes/neverThrows.test.ts
   cp /tmp/claude-1000/s/836289990101/scratchpad/loadNotes.bak packages/use-cases/notes/loadNotes.ts
   cmp /tmp/claude-1000/s/836289990101/scratchpad/loadNotes.bak packages/use-cases/notes/loadNotes.ts && echo restored
   ```
   **Expect:** the vitest run fails with `Tests  1 failed | 4 passed (5)` and `Error: boom`, then
   `cmp` prints nothing and `restored` is printed. Step 1 passes again afterwards.

## Not covered

- The app (`apps/web`) still has its own `catch` and `unexpectedFailure`; node `notes-pipe` removes
  them. Nothing visible changes in this node.
- `return()` on a notes use-case is not covered by the guarantee (by design).
