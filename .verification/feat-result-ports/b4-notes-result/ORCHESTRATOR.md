# Orchestrator acceptance: b4-notes-result

Run by hand in the worktree, 2026-12-12. Docker running; app on 5205.

| Step | Result | Seen |
| --- | --- | --- |
| 1 `pnpm code-check` | PASS | exit 0; use-cases 239, adapters 130, web 46, others at baseline |
| 2 `pnpm test:slow` | PASS | services/api 47, adapters contract 23, exit 0 |
| 3 storage and in-memory failure tests | PASS | `Tests 17 passed \| 31 skipped (48)` |
| 4 no `rejects.toThrow` for expected failures | PASS (second run) | one line, `contract.test.ts:193`, the bug-path serialisation test |
| 5 ARCHITECTURE example | PASS | no `"refused"`; line 273 reads `{ kind: "rejected"; reason: string }` |
| 6 missing DELETE route | PASS | exit 1, `2 failed \| 21 passed (23)`, both `Error: the client uses a route the API does not offer: DELETE /notes/…`; restored, `cmp` identical, `git status services` clean |
| 7 dev server | PASS | `up` |
| 8 blocked localStorage (`blocked-storage.mjs`) | PASS | every expected line, `page errors: []`, `ALL OK`; opened `01-blocked-could-not-load.png` (red alert) and `04-unblocked-reloaded.png` (note listed) |
| 9 unblocked save and reload | PASS | scripted with Playwright rather than by hand: "Saved" shown, 0 alerts, note listed after reload |
| 10 stop server | PASS | `stopped` |

First run: step 4 FAILED as then written ("no output"), because round 1 added a correct bug-path
`rejects.toThrow(TypeError)`. The implementer rewrote the Expect; re-run matches.

Diff read in full (23 files plus round-1 fixes). It merges with b5 on `packages/use-cases/index.ts`
only, where both sides add export lines.

Break test: in `loadNotes.ts`, `if (!listed.ok)` → `if (listed.ok === false && listed.error.kind
=== "rejected")`: "reports a failure instead of throwing when storage fails" failed (1 of 53).
Restored, `cmp` identical.

Review: round 1 CHANGES REQUESTED (JSON.stringify inside the outage catch in localStorage and
HTTP; body-read failure as unreadable; comment width); round 2 APPROVE.
