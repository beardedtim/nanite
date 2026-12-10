# Summary: move the Chat and Notes domain rules into use-cases

Plan: `.scratch/domain-owns-chat-rules/PLAN.md` (gitignored). The run is in `DAG.md`.

## Results against the baseline

| Package            | Baseline (`00-baseline.log`) | Final (`final-code-check.log`) |
| ------------------ | ---------------------------- | ------------------------------ |
| use-cases          | 119                          | 133                            |
| components         | 34                           | 34                             |
| adapters           | 65                           | 65                             |
| widgets            | 39                           | 39                             |
| features           | 60                           | 60                             |
| apps/web           | 33                           | 33 (unchanged tests)           |
| `pnpm code-check`  | exit 0                       | exit 0, no warnings or infos   |

## DAG as it ran

| Node                  | Plan steps         | Rounds                                        | Merge                        |
| --------------------- | ------------------ | --------------------------------------------- | ---------------------------- |
| `archive-stops-reply` | 1, 2               | approved in round 1                           | `8ffb3e8`                    |
| `send-never-throws`   | 3                  | approved in round 1                           | `3ec5a67`                    |
| `notes-never-throw`   | 6 (code)           | round 2 (fixed a manual step that would discard the change) | `6a3aa1e` |
| `prepare-message`     | 4, 5               | round 2 (evidence for the double-send guard)  | `86c0d57`                    |
| `notes-pipe`          | 7 (+ 6's docs)     | approved in round 1; scoped the ARCHITECTURE "never throws" wording | `f7562e9`  |

Each node has its own folder holding `SUMMARY.md`, `red-tests.md`, `REVIEW-*.md` and
`ORCHESTRATOR.md`. `ORCHESTRATOR.md` records my own run of the node's manual steps, one break of my
own that turned a test red, and a `code-check`.

## Claims and evidence

- **The app no longer reads, builds or catches events.** `final-dod-checks.log`: both greps exit 1.
- **Send-eligibility rules live only in use-cases.** The private `sendRefusal` appears only in
  `prepareMessage.ts`, and `index.ts` doesn't export it (`final-dod-checks.log`).
- **Stop-on-Archive is owned by the reducer.** `archive-stops-reply/red-tests.md` and its
  `ORCHESTRATOR.md`.
- **`sendMessage` and the notes use-cases never throw from their own work.**
  `send-never-throws/` and `notes-never-throw/` (red tests and the orchestrator's breaks).
- **Nothing the User sees changed.**
  - The app tests are unedited and pass 5 runs in a row (`repeat-runs.log`).
  - The manual run (`record-output.log` and screenshots 01–04, all opened) matches every Expect.
  - No feature, widget or component changed (`final-dod-checks.log`).
- **The docs are updated.**
  - GLOSSARY: Archived, Stopped and the new Refused.
  - ARCHITECTURE: synchronous acceptance, never throws, cancelling, and event flow.

## Deviations from the plan

These are recorded at the top of the plan.

- Steps 1 and 2, and steps 4 and 5, each ran as one node.
- Step 6's ARCHITECTURE.md paragraphs landed in `notes-pipe`. In ARCHITECTURE "Shape of a
  use-case" they read: never throws, then cancelling, then synchronous acceptance.
- The "never throws" rule is scoped to the use-case's own work. A caller's `throw()` is covered only
  where the use-case says so.
- `portsWithANote` was renamed `portsWithOneNote`, because of Biome's naming rule.
- The Stop test uses a stream whose reads never settle, instead of `fakeAssistant(never)`.

## Unverified

- **The app's `archive`** has no app-level test, because no screen exposes Archive. It is covered at
  the reducer seam only.
- **The store's guard against two sends in one tick** has no automated test, because no seam in
  TESTING.md reaches it. Only the evidence probe (`prepare-message/guard-probe.log`) shows it, run in
  that node's worktree. A follow-up is in the plan.
- **"unavailable" refusals, failed Replies and failed notes storage** can't be caused in the dev
  app. Unit and app tests cover them; I did not see them happen by hand.
- **A caller's `throw()` at `messageSent`** still propagates. This is by design and documented.
