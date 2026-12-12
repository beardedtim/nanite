# Orchestrator acceptance: b7-adapter-throw-lint

Run by hand in the worktree, 2026-12-12.

| Step | Result | Seen |
| --- | --- | --- |
| 1 `pnpm check:lint` | PASS | `Checked 257 files … No fixes applied.`, no diagnostics |
| 2 `prove-plugin.sh` (15 probes) | PASS | 1: `clock.ts:9:3 plugin`, 1 diagnostic; 2: suppressed; 3: `localStorageNotesRepository.ts:97:5`; 4–8, 10, 11: 0 plugin diagnostics in excluded files; 9: root plugins still run; 12: `oidcIdentity.ts` still linted; 13–15: the documented gaps; every probe restored; `git status` unchanged |
| 3 suppressions | PASS | exactly three, in `seeded`, `parseSteps` and the empty-prefix check, each with a reason |
| 4 `throwIfAborted` | PASS | no match, exit 1 |

Diff read in full: the new `.grit` file, one `biome.jsonc` override, three comment lines.

Break test: emptied the override's `plugins` and appended an unmarked `throw` to
`system/clock.ts`; `check:lint` did not flag it, and reported the three D5 comments as
`suppressions/unused`. Restored (`cmp` identical for `biome.jsonc`, `git checkout` for
`clock.ts`). Final `pnpm code-check`: exit 0, counts unchanged.

Review: round 1 APPROVE with nits; nits 1–3 applied (exclude `*.test.tsx` and
`oidc/testManager.ts`, hand the lint's blind spots to b8); round 2 APPROVE.
