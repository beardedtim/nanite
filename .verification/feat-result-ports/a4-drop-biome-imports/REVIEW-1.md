# Review 1: a4-drop-biome-imports

VERDICT: APPROVE

## Findings

- **nit**: `SUMMARY.md` claims table, row 1. The claim that every non-import override setting
  survives rests on a diff that was "run in session, not saved". No evidence file backs it. My
  probe below confirms the claim, so the claim is true, but the summary should only claim what a
  saved file shows. Failure scenario: a later reader can't check the claim without re-running it.
- **nit**: `HANDOFF.md`, "For a5-docs-depcruise". The note names `.docs/ARCHITECTURE.md` but not
  `README.md:17-18` ("Biome lint enforces the imports between layers…"). The plan's "Docs that
  name Biome" section and `MANUAL_TEST_STEPS.md` "Not covered" both list it, so a5 will most
  likely still find it. Failure scenario: an a5 that reads only this hand-off misses the README
  line.

## What I checked and found sound

- **Scope (A4, E1, Current state > Biome).** Against `git merge-base HEAD feat/result-ports`
  (`e926746`), the diff touches only `.biome/use-cases-type-only.grit` (deleted) and
  `biome.jsonc`. It removes all eight `noRestrictedImports` blocks and the plugin override. Five
  overrides held nothing else, so they go entirely: `apps/**`+`packages/**`, components,
  widgets+features, use-cases and adapters. The `services/api/test/**`+`vitest.config.ts` override
  also held only `noRestrictedImports`, so it goes too. Two overrides keep their other settings:
  the contract tests (`noNodejsModules: off`) and `services/**` (`noNodejsModules`,
  `noProcessGlobal`, `noProcessEnv` off). The barrel and tooling-config overrides are unchanged.
  The root `plugins` list (`no-module-mocks`, `no-test-ids`) is unchanged. `useImportType` is still
  on through preset `all`. `git grep` finds `use-cases-type-only.grit` and `noRestrictedImports`
  only in `.docs/ARCHITECTURE.md`, and those lines are a5's job. No script or config refers to the
  deleted file.
- **No non-import lint result changed (probe).** I set up two scratch repos, one with the
  merge-base `biome.jsonc` and `.grit` files and one with the new ones. Into each I put the same
  19 probe files. Every file breaks many rules: a Node import, a React import, a value import from
  `@nanite/use-cases`, a default export, `process.env`/`process.cwd()`, `console`, `debugger`,
  `var` and `export *`. The files cover every removed override's `includes`: `apps/web/src`,
  components (source and test), widgets, features, use-cases, lib, adapters, `*.contract.test.ts`,
  `adapters/http/test`, `services/api/src`, `services/api/test` (plain and `*.test.ts`), and
  `services/api/vitest.config.ts`. They also cover the kept overrides' files: `packages/*/index.ts`,
  `services/api/index.ts`, `packages/adapters/vitest.config.ts` and `.biome/x.mjs`. I ran
  `biome lint` (2.6.10) on each repo and compared the (category, file) lists. 257 diagnostics
  before and 231 after. The only ones missing after are 18 `lint/style/noRestrictedImports` and
  8 `plugin` (use-cases-type-only). With those two filtered out, the lists are identical. That
  includes `noNodejsModules`, `noProcessGlobal`, `noProcessEnv`, `noBarrelFile`, `noDefaultExport`
  and `useImportType` on every file.
- **dependency-cruiser alone still catches what Biome did.** All checks ran in a scratch copy of
  the worktree (a fresh git repo, now deleted):
  - `prove-all.sh` (identical to a3's): `probes passed=69 failed=0`, 69 of 69 trees restored.
  - `four-rules.sh` reproduces the log as recorded. Matrix, third-party and lib exit 2 and type-only
    exits 1, each naming its rule. Biome names neither `noRestrictedImports` nor the plugin.
    `packages/lib/index.ts` is restored byte-identical. This covers Step 1.6 (G3) on the real
    package.
  - An inline `import { type Note }` in widgets: `lint/style/useImportType`, `Found 1 warning.`,
    "Some warnings were emitted", so `check:lint` still fails. That is the same as
    `inline-type-check-lint.log`.
  - Coverage: the modules dependency-cruiser sees under `apps packages services` are exactly the
    194 tracked `.{js,ts,jsx,tsx,mjs,cjs}` files there. No file Biome's import rules covered falls
    outside dependency-cruiser. Every restriction in "Current state > Biome" has a matching rule in
    `.dependency-cruiser.mjs` (service-api, hono, postgres, testcontainers, deep imports, oidc,
    tiptap/markdown, wouter, use-cases in components, UI in use-cases/adapters, and services'
    standalone/no-UI rules).
- **red-tests.md.** I reproduced three entries: matrix, type-only and lib (and also third-party
  and inline-type).
- **MANUAL_TEST_STEPS.md.** Every step is runnable, and its Expect matches what I saw:
  `Checked 254 files`, `228 modules, 707 dependencies`, the four-rules output and
  `probes passed=69 failed=0`.
- **Check command.** `timeout 300 pnpm code-check` in the worktree exits 0. Lint shows
  `Checked 254 files … No fixes applied.` and deps shows
  `✔ no dependency violations found (228 modules, 707 dependencies cruised)`. All test suites pass
  (web 46/46), with no diagnostics.
- The worktree is unchanged by the review (`git status` shows only the node's changes and its
  evidence folder).
