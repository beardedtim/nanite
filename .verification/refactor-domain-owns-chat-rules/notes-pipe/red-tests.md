# Red tests: notes-pipe

No test was added or changed. The existing app tests guard the store, so the plan's break was run
against them.

## Behaviour: the notes store folds every use-case event into the reducer

- **Bug:** `apps/web/src/state/useNotesState.ts`, in `runNow`: `drain(start(), dispatch)` →
  `drain(start(), () => undefined)` (events are drained but never folded).
- **Run:** `cd apps/web && timeout 300 pnpm exec vitest run test/recovering-from-storage-errors.test.tsx test/managing-notes.test.tsx test/moving-on-from-notes.test.tsx`
  (full output: `red-break.log`).
- **Result:** `Tests  16 failed | 1 passed (17)`, exit 1. The test the plan names went red:

  ```
  FAIL  |chromium| test/recovering-from-storage-errors.test.tsx > when notes storage fails > tells the user when the notes cannot be loaded
  VitestBrowserElementError: Cannot find element with locator: page.getByRole('alert')
  ```

- **Restore:** copied back from a backup taken before the edit; `cmp` against the backup printed
  nothing and the script echoed `identical`. The same three files then pass (`notes-tests.log`,
  17 passed, taken before the break with the same file contents).
