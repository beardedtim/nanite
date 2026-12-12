# Hand-off: b1-lib

## For b3-b6 (nodes that start using Result)

- Import as `import { err, ok, type Result } from "@nanite/lib";`. Every consumer that needs it
  (use-cases, adapters, apps/web) already has the workspace dependency; no `pnpm install` needed.
- `ok()` with no argument is `Result<void, never>`, assignable to `Result<void, E>`.
- The generic type parameters that used to be `Result` are now `Returned` (`drain`,
  `reportingFailures`, `reportingSessionFailures`, `attempt`, `SerialQueue`, the `run` helpers).
- The plan's Step 2 grep (`<Result\b|...`) matches every `Promise<Result<…>>`, so don't use it to
  check for shadowing after this node. Use
  `git grep -nE "<([A-Za-z]+, )*Result(,|>|\s+extends|\s*=)" -- '*.ts' '*.tsx'` instead.

## For a4-drop-biome-imports (Step 1.6, G3)

- `packages/lib/index.ts` currently has no imports; the result module imports nothing either.
