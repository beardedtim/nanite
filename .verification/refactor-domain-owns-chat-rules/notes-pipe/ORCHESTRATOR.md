# Orchestrator acceptance: notes-pipe

I ran every step myself, after the review round-1 rewording and the `pnpm fmt` re-wrap. Output is
in `orchestrator/`.

- Step 1: PASS. Run with my own Playwright script (`orchestrator/record.mjs`) against a dev server
  on 5204. The URL is `/notes`, "Shopping list" is listed, there are 0 alerts and 0 page errors, and
  "Select a note" shows. I opened `orchestrator/01-note-listed.png`.
- Step 2: PASS. Exit 0, 3 files, 17 tests passed.
- Step 3: PASS. No matches, `exit=1`.
- Step 4: PASS. No output.
- The ARCHITECTURE.md paragraphs: I read "Shape of a use-case". "Never throws" (in its reworded,
  scoped form) and "Cancelling" follow the `askAssistant` block, before "Synchronous acceptance",
  and the section reads coherently.

## Own break

In `write`, ran the use-case but returned `fallback` instead of its result. "creates a note and
opens it", "gives a new note a fresh ID…" and "deletes a note once the user confirms" went red. The
file was restored and `cmp` confirmed it byte-identical.

## Repeat runs

The implementer's repeat runs predate the `pnpm fmt` re-wrap, so I ran the whole app suite again 5
times on the final code. All 5 exited 0 with 33/33 (`orchestrator/repeat-runs.log`).
