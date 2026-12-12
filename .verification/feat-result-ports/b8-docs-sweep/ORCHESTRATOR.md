# Orchestrator acceptance: b8-docs-sweep

Run by hand in the worktree, 2026-12-12.

| Step | Result | Seen |
| --- | --- | --- |
| 1 step-8.1 table | PASS | `grep hits: 125, table rows: 125`, both lists empty |
| 2 no code change | PASS | one line in `scriptedAssistant.ts`, inside the doc comment |
| 3 scripted Assistant tests | PASS | `Tests 26 passed (26)` |
| 4 Ports and failures | PASS | the rule is stated by purpose: a use-case with no safety-net wrapper may `catch` only as its bug net |
| 5 no-adapter-throw bullet | PASS | names the lint's blind spots and silencers, as b7's HANDOFF.md says |
| 6 TESTING throwing fakes | PASS | `prepareMessage.test.ts:90`, `:99`; `sendMessageFailure.test.ts:69` "bug-path" |
| 7 ADR 0004 | PASS | two bullets changed (abort ends a stream; what the plugin can't see) |
| 8 GLOSSARY.md | PASS | no diff |
| 9 `pnpm code-check` | PASS | exit 0, counts unchanged |

Diff read in full: ARCHITECTURE.md (Ports and failures paragraph, the no-adapter-throw bullet),
TESTING.md (Failures at a port), ADR 0004 (two Consequences), one doc-comment line.

Break test: deleted one row of `step-8.1-table.md`; `check-table.py` reported `table rows: 124`
and `missing from table: [('use-cases/identity/ports.ts', 23)]`. Restored, `cmp` identical.

Review: round 1 CHANGES REQUESTED ("one catch" was false for sendMessage; two wording nits);
round 2 APPROVE with one nit ("the one throwing fake"), fixed.
