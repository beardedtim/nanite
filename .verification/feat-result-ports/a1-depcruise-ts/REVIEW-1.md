# Review 1: a1-depcruise-ts

VERDICT: APPROVE

## Findings

- **nit**: no `HANDOFF.md` (`.verification/feat-result-ports/a1-depcruise-ts/`). Without the
  TypeScript it needs, dependency-cruiser fails silently. I removed `packageExtensions` in a
  scratch copy and reinstalled. `depcruise --no-config packages/use-cases/index.ts` still printed
  "✔ no dependency violations found" and exited 0, but it cruised 19 modules instead of 123,
  because it skips `.ts` files it can't parse. A2's acceptance check ("`pnpm check:deps` exits 0
  with no warning") would also pass in that state. A hand-off note for A2 (or A3) saying "a green
  `check:deps` doesn't prove TypeScript was parsed; check the module count or `--info`" would stop
  a later node from trusting a hollow pass. This does not block: A1's own check (`--info`) covers it.

## Checked and sound

- **Scope versus the DAG row and Step A1**: the diff touches exactly `pnpm-workspace.yaml`
  (catalog entry with its comment under Tooling, and the `packageExtensions` block word for word
  from the plan), the root `package.json` devDependency as `catalog:`, `pnpm-lock.yaml`, and one
  R2 bullet in ARCHITECTURE.md "Third-party packages" whose wording matches R2. Nothing belongs to
  A2 (no config, no `check:deps` script). G2 is handled correctly: work started from the committed
  state and `@swc/core` appears nowhere (`grep -c` gives 0 in all three files). Leaving the commit
  (A1.6) to the orchestrator is fine.
- **Lockfile**: `pnpm install --frozen-lockfile` exits 0. The diff only adds things: the catalog
  and importer entries, `packageExtensionsChecksum`, dependency-cruiser's tree, and
  `typescript@6.0.3`. No existing entry is removed or changed. The "Ignored build scripts"
  warning (esbuild, protobufjs, ssh2, cpu-features) was already there before this node; none of
  those packages comes from this diff.
- **Acceptance**: `npx depcruise --info` shows `dependency-cruiser@18.9.1` and ✔ `typescript@6.0.3`,
  ✔ `.ts`, ✔ `.tsx`. `pnpm --filter @nanite/use-cases exec tsc --version` prints `Version 7.0.2`.
  On top of `--info`, I ran a real cruise of `packages/use-cases/index.ts`: 123 modules, exit 0.
  dependency-cruiser's TypeScript 6.0.3 parses the repo's code.
- **Red check** (the only entry in `red-tests.md`): reproduced in a scratch copy, which I have
  since deleted. With the block removed and a fresh install, the lockfile has no
  `typescript@6.0.3` and `--info` shows `x typescript`, `x .ts`, `x .tsx`, as the file says.
- **`pnpm code-check`** (`timeout 300`, unpiped, in the worktree): exit 0, with no warnings or
  errors. Test counts match `code-check.log`: use-cases 235, components 34, adapters 128,
  widgets 41, features 71, web 46.
- **MANUAL_TEST_STEPS.md**: every step is one runnable command, and each **Expect** matches what
  I saw (version line, transpiler row, tsc 7.0.2, grep output, ARCHITECTURE bullet, code-check
  exit 0). "Not covered" correctly hands running depcruise on the repo to A2.
- **SUMMARY.md**: every claim is backed by a log I re-ran. "Unverified: none" holds. There are
  no screenshots, which is correct since nothing in this node is visible.
