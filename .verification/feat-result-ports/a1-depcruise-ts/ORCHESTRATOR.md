# Orchestrator acceptance: a1-depcruise-ts

Run by hand in the worktree, 2026-12-12.

| Step | Result | Seen |
| --- | --- | --- |
| Setup `pnpm install --frozen-lockfile` | PASS | exit 0 |
| 1 `npx depcruise --info` | PASS | `dependency-cruiser@18.9.1`; `✔ typescript ... typescript@6.0.3`; `✔ .ts`, `✔ .tsx` |
| 2 `tsc --version` in use-cases | PASS | `Version 7.0.2` |
| 3 `packageExtensions` block | PASS | at line 8, with the plan's comment |
| 4 catalog and devDependency, no swc | PASS | catalog line 25 with comment; `package.json:22`; `swc/core` count 0 in all three files |
| 5 R2 bullet in ARCHITECTURE.md | PASS | one "One exception" bullet under Third-party packages |
| 6 `pnpm code-check` | PASS | exit 0, no diagnostics |

Diff read in full: only the four intended files plus evidence.

Break test: removed the `packageExtensions` block, deleted dependency-cruiser from the store
links, reinstalled: `--info` showed `x typescript`, `x .ts`, `x .tsx`. Restored both files from
backups (`cmp` identical), reinstalled frozen: `✔ typescript@6.0.3` again.

Review: round 1 APPROVE. Its nit (a green `check:deps` can be hollow if TypeScript is not parsed)
goes to the plan's hand-off notes for a2 and a3.
