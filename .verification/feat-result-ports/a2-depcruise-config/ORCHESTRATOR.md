# Orchestrator acceptance: a2-depcruise-config

Run by hand in the worktree, 2026-12-12.

| Step | Result | Seen |
| --- | --- | --- |
| 1 `npx depcruise --info` | PASS | `✔ typescript ... typescript@6.0.3`, `✔ .ts`, `✔ .tsx` |
| 2 `pnpm check:deps` | PASS | `✔ no dependency violations found (198 modules, 475 dependencies cruised)`, exit 0 |
| 3 `pnpm code-check` | PASS | exit 0; `check:deps` runs after `check:lint`, before `check:types`, with the same line |
| 4 probe config | PASS | `x 218 dependency violations ... 198 modules`, exit 218; real config sha256 unchanged |
| 5 biome on the config | PASS | `Checked 1 file`, no warning |
| 6 JSON counts | PASS | `modules=198 deps=475 typeOnly=149 unresolved=0` |

Diff read in full: `.dependency-cruiser.mjs`, `package.json` scripts, one `biome.jsonc` include.

Break test: added a formatted rule forbidding `^packages/use-cases/` to the real config and ran
`pnpm code-check`: it stopped at `check:deps` with 218 violations, exit 218. Restored from backup,
`cmp` identical. (A first attempt with an unformatted edit stopped at `check:fmt` instead, which is
also correct, but did not reach `check:deps`.)

Review: round 1 CHANGES REQUESTED (step 4 reverted with `git checkout` on an untracked file);
fixed with a probe config; round 2 APPROVE.
