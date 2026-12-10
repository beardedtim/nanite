# Manual test steps: the app's notes store folds use-case events without making any up

Nothing the User sees should change. Step 1 checks notes still work in the real app; steps 2–4 run
the app's notes tests unchanged and check the store no longer builds or catches failures.

## Setup

```sh
cd <the checkout holding this node's commit>
pnpm install
pnpm --filter @nanite/app-web exec vite --port 5204 --strictPort
```

The dev app stores notes in the browser's localStorage. For a clean list, use a private window.

## Steps

1. Open http://localhost:5204/notes. Click **New note**, type `Shopping list` in the **Title** box,
   then click **Notes** in the top navigation to go back to the list.
   **Expect:** the URL is `http://localhost:5204/notes`, "Shopping list" is in the list, "Select a
   note" shows on the right, and no error message is shown. (recording: `01-note-listed.png`)
2. From the repo root, run:
   `cd apps/web && timeout 300 pnpm exec vitest run test/recovering-from-storage-errors.test.tsx test/managing-notes.test.tsx test/moving-on-from-notes.test.tsx`
   **Expect:** `Test Files  3 passed (3)` and `Tests  17 passed (17)`, exit code 0.
3. From the repo root, run:
   `grep -nE 'notesFailed|unexpectedFailure|catch' apps/web/src/state/useNotesState.ts; echo exit=$?`
   **Expect:** no matching lines, then `exit=1`.
4. From the repo root, run: `git diff main --stat -- apps/web/test`
   **Expect:** no output (no app test was changed).

## Not covered

A failed notes load or save cannot be caused in the dev app; step 2's
`recovering-from-storage-errors.test.tsx` covers both. The `.docs/ARCHITECTURE.md` paragraphs are
prose: read "Shape of a use-case" and check the "never throws" and "Callers cancel through an
`AbortSignal`…" paragraphs sit after the `askAssistant` code block, before the "When the caller must
know at once…" paragraph.
