# Review 1: notes-pipe

VERDICT: APPROVE

## Findings

- **nit**: `.docs/ARCHITECTURE.md:212-213`. "An effectful use-case **never throws**" does not say
  what it leaves out. It does not cover a `throw()` the caller sends: `sendMessage` still rethrows
  one sent at `messageSent` (`packages/use-cases/chat/sendMessage.ts:215-219`). The wording is the
  plan's, word for word. Its "Every failure… is reported as an event" reasonably means the
  use-case's own failures. The next paragraph also covers `return()`. Apps only call `next()`
  (`drain.ts`), so the claim "Apps therefore consume events without a `catch`" holds for every
  current caller. The risk is small: a future caller reads "never throws" as covering `throw()`,
  sends one at `messageSent`, and gets a rejection. The `sendMessage` JSDoc documents this
  exception, which is enough for now.
- **nit** (an observation, no change needed): with the `catch` gone, a notes use-case that rejects
  (a bug in use-cases) makes the first load an unhandled rejection (`void enqueue(loadNow)`,
  `useNotesState.ts:113`). It makes a write reject to its caller. The plan wants this ("surface as
  an unhandled rejection instead of being hidden"). The queue does not wedge (probe below).

## What I checked and found sound

- **Scope**: the diff covers exactly the step 7 file list and the plan's "afterwards" snippet.
  `runNow` is now `drain(start(), dispatch)` through the shared `./drain`. `unexpectedFailure`, the
  local `drain`, `Dispatch` and the `try`/`catch` with its comment are deleted. `fallback` stays
  only on `write`. The diff adds both ARCHITECTURE.md paragraphs with the plan's exact wording, and
  "Cancelling" replaces the old `return()` paragraph in place. No other node's work is in the diff.
  "Event flow" is unchanged and already has the `prepare…` clause.
- **Deviation (the order of the paragraphs)**: I read the whole "Shape of a use-case" section. It
  goes: the generator shape, then the code block, then "never throws", then how to cancel (with
  `return()` as the exception to the ending event), then the split for synchronous acceptance.
  That order reads coherently, arguably better than the plan's. The guarantee about the generator
  comes first, and the `prepareXxx` paragraph's "It never throws" then reads as the same rule
  applied to the synchronous half. Nothing contradicts the "Why" paragraph, "Event flow" or the
  rest of the doc. Accepted.
- **The doc matches the code**: `sendMessage` Stops through `signal` and ends with its own
  `replyStopped`, and its JSDoc says `return()` leaves the Reply "replying". The notes use-cases
  take no signal, so "cannot be cancelled" is accurate for them. All four notes generators wrap
  `reportingFailures`, so they never reject.
- **The queue and load-before-write are unchanged**: in `serialQueue.ts`, `write`'s
  `loaded.current || await loadNow()` gate, the StrictMode guard and `ready` are all as they were
  at HEAD.
- **A use-case that rejects**: I probed a scratch copy of `serialQueue.ts` and `drain.ts` under
  Node 24. A queued `drain` over a generator that yields and then throws passed its event to
  `fold`, and its promise rejected with the error. The next queued task still ran and resolved `7`.
  The queue does not wedge, and `loaded` stays false, so the next write retries the load.
- **`pnpm code-check`**: I ran `timeout 300 pnpm code-check` in the worktree. Exit 0, with no
  warnings or infos. There were 133 use-cases tests, 34 components, 65 adapters, 39 widgets, 60
  features and 33 apps/web.
- **Red test**: I reproduced the only entry, in a scratch copy of the worktree. With
  `drain(start(), () => undefined)`, the run gave `16 failed | 1 passed (17)`, exit 1, and the
  plan's named test "tells the user when the notes cannot be loaded" failed. No test was added or
  changed, so there were no further entries to spot-check.
- **Definition of done on this worktree**:
  - (2) Both greps print nothing (exit 1).
  - (3) `index.ts` does not export `sendRefusal`. The only file that names it is
    `packages/use-cases/chat/prepareMessage.ts`.
  - (5) `repeat-runs.log` has 5 runs of `7 passed (7)` files and `33 passed (33)` tests.
    `git diff --stat main -- apps/web/test` is empty.
  - (6) `git diff --stat main -- packages/features packages/widgets packages/components` is empty.
- **Glossary and layers**: the app imports no wording. `unexpectedNotesFailure` is not referenced
  under `apps/`. The imports are unchanged apart from `./drain`.
- **Manual test steps**: each step is a single runnable action on port 5204. The Expect lines
  match the real code: the "New note" button, the "Title" textbox, the "Notes" nav link and the
  "Select a note" placeholder. "Not covered" points to the right tests.
- **Evidence**: `01-note-listed.png` (opened) shows `/notes` with "Shopping list" listed, "Select a
  note" on the right and no alert, which matches step 1 and `record.mjs`. Every claim in SUMMARY is
  backed by a log, or by a check I re-ran by hand (greps, diff --stat).
- **Hand-off**: this is the last node, so no HANDOFF.md is needed. It covered every hand-off
  note addressed to `notes-pipe` (from notes-never-throw and prepare-message). The `return()`
  caveat is documented, `drain` is imported as specified, and `useConversationsState.ts` is
  untouched.

Scratch copies under `/tmp/claude-1000/s/836289990101/scratchpad` were deleted. No dev server was
started.
