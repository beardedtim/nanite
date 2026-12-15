# Manual test steps: contracts provided anywhere above, with state and actions split

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-context-actions/evidence.tar.xz -C .verification/feat-context-actions`.

A refactor with no visible change. Steps 1–3 drive the real code through commands; step 4 is the
in-browser check, which the orchestrator could not run (see Not covered).

## Setup

From the repo root, on `feat/context-actions`:

```sh
pnpm install
# First run on a machine only:
pnpm --filter @nanite/app-web exec playwright install chromium
```

Run browser test commands one at a time: parallel Vitest browser runs flake on some machines with
"Failed to fetch dynamically imported module".

## Steps

1. `bash .verification/feat-context-actions/final-criteria.sh`
   **Expect:**
   - A1–A3: ADR 0013 exists; ARCHITECTURE.md counts are 0, 1, 4 and 0, and the file shows `ChatContract` and `ChatActions`, the `useXxxActions` widgets line and three "ensure an ancestor" lines. ARCH_DIAGRAMS.md has `send(text) via ChatActions`, and the TESTING.md row renders inside both contexts.
   - A4: `Tests  6 passed (6)` and the export on `packages/components/index.ts:12`.
   - A5: 16 lines of `interface=1 context=1 accessor=1 barrel=3`. No `XxxContract` body lists an action.
   - A6: 14 test files.
   - A7: 18 providers, each traceable to a `useStableActions` line.
   - A8: `Tests  136 passed (136)`, with both diff checks empty.
   - A10: only `useSearchContract.ts` changed under `state/`.
   - A11: 0 hits and `same`.
   - A12: both `{ state, actions }` shapes.

   (evidence: `final-criteria.log`)
2. `pnpm code-check; echo "exit=$?"`
   **Expect:** `exit=0`, no warnings. Test counts are components 50 (44 before), widgets 131 (121), features 114 (108), apps/web 136 (136). (evidence: `post-merge-all-check.log`)
3. `pnpm --filter @nanite/components exec vitest run stable-actions --reporter=verbose`
   **Expect:** six passing tests:
   - same object across re-renders
   - calls reach the latest function
   - a child's effects see the latest function, with and without StrictMode
   - the same keys in another order keep the object
   - a key-set change throws `useStableActions: the actions changed from send, stop to retry, send, stop`
4. In the browser, after `task dev`, open http://localhost:5173, sign in as the dev test user, and then:
   - On Assistant, send a Message and press Stop while it replies.
   - On Search, search for a word, toggle a Collection and try again.
   - On Notes, create a note, edit it, switch to another note and back, and delete it.
   - Use the header links and the Color Scheme toggle.

   **Expect:** everything behaves as on `main`. Search needs Soren on `SOREN_URL`; without it, Search shows its error and Try again.

## Not covered

- Step 4 was **not run** by the orchestrator. The browser extension was not connected, and it did
  not script a sign-in unasked. The 136 app tests, which render the real app through `renderApp`,
  stand in for it, as the plan says.
- Re-render counts (that a unit reading only actions no longer re-renders on state changes) were
  not measured.
