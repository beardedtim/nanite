# Manual test steps: dependency-cruiser config and `check:deps`

## Setup

Run every command from the worktree root
(`/home/mothew/Projects/nanite/.worktrees/a2-depcruise-config`, or the repo root once merged).
Dependencies must be installed (`pnpm install`). No server is needed.

## Steps

1. `npx depcruise --info`
   **Expect:** the transpiler table shows `✔ typescript ... typescript@6.0.3`, and `✔ .ts` and `✔ .tsx`.

2. `pnpm check:deps; echo "exit=$?"`
   **Expect:** `✔ no dependency violations found (198 modules, 475 dependencies cruised)`, then
   `exit=0`, with no other warning or error. About 198 modules means TypeScript was parsed; if
   TypeScript were skipped, the count would be far lower and the exit code would still be 0.

3. `pnpm code-check; echo "exit=$?"`
   **Expect:** the `code-check` script line reads
   `pnpm check:fmt && pnpm check:lint && pnpm check:deps && pnpm check:types && pnpm test`, a
   `> depcruise apps packages services` section prints the same `✔ no dependency violations found`
   line, and the run ends with `exit=0`. (log: `code-check.log`)

4. Check that a violation fails the check, without editing the real config. The probe config
   imports `.dependency-cruiser.mjs` and adds one rule forbidding every import of
   `^packages/use-cases/`. Run
   `npx depcruise apps packages services --config .verification/feat-result-ports/a2-depcruise-config/probe.dependency-cruiser.mjs; echo "exit=$?"`.
   **Expect:** `error probe: ... → packages/use-cases/index.ts` lines, then
   `x 218 dependency violations (218 errors, 0 warnings). 198 modules, 475 dependencies cruised.`
   and `exit=218`. `.dependency-cruiser.mjs` is untouched. (log: `red-probe-check-deps.log`)

5. `npx biome lint --error-on-warnings .dependency-cruiser.mjs; echo "exit=$?"`
   **Expect:** `Checked 1 file`, no `noDefaultExport` warning, `exit=0`.

6. `npx depcruise apps packages services --output-type json | node .verification/feat-result-ports/a2-depcruise-config/count-deps.mjs`
   **Expect:** `modules=198 deps=475 typeOnly=149 unresolved=0`. A non-zero `typeOnly` shows
   `import type` is counted (`tsPreCompilationDeps`). (log: `options-check.log`)

## Not covered

- No `forbidden` rules exist yet (node a3 writes them), so nothing checks a real boundary.
- The `exclude` of `dist` and `.verification` is not exercised: neither appears under
  `apps`, `packages` or `services` today.
