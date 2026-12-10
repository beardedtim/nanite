# Step 0: red tests

No new tests: pure refactor (type-only move of the `Clock` and `IdGenerator` ports), existing suites
pass unchanged. Nothing new to see red.

Test counts per package, before vs after (from `pnpm test` before the change and from
`code-check.log` after):

| Package             | Before (files / tests) | After (files / tests) |
| ------------------- | ---------------------- | --------------------- |
| packages/use-cases  | 6 / 44                 | 6 / 44                |
| packages/components | 2 / 14                 | 2 / 14                |
| packages/adapters   | 4 / 48                 | 4 / 48                |
| packages/widgets    | 2 / 17                 | 2 / 17                |
| packages/features   | 4 / 40                 | 4 / 40                |
| apps/web            | 6 / 25                 | 6 / 25                |

All pass both times. No source was deliberately broken, so there is nothing to restore.
