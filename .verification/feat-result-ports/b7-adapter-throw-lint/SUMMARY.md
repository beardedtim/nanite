# SUMMARY: b7-adapter-throw-lint (Part B, Step 7)

## Files changed

- `.biome/no-adapter-throw.grit` (new): flags every `JsThrowStatement()`.
- `biome.jsonc`: an override for `packages/adapters/**`, excluding `**/*.test.ts`,
  `**/*.test.tsx` (vitest's include), `packages/adapters/http/test/**`,
  `packages/adapters/oidc/testManager.ts` (test support, imported only by `oidcIdentity*.test.ts`)
  and `packages/adapters/shared/notesRepositorySuite.ts`, with
  `plugins: ["./.biome/no-adapter-throw.grit"]`.
- `packages/adapters/memory/inMemoryNotesRepository.ts`, `packages/adapters/memory/scriptedAssistant.ts`,
  `packages/adapters/storage/localStorageNotesRepository.ts`: one
  `// biome-ignore lint/plugin/no-adapter-throw: <why this is a bug>` each, at the D5 sites.

No code behaviour changed; the three source edits are comments.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| With the plugin on and no comments, lint flags exactly the three D5 sites and nothing else | `lint-before-ignores.log` (`Found 3 errors.`) |
| `pnpm check:lint` passes with the comments | `lint-after.log`, `code-check.log` |
| An unmarked `throw` in an adapter fails lint, and the message names `lint/plugin/no-adapter-throw` | `prove-plugin.log` probe 1 |
| A `biome-ignore lint/plugin/no-adapter-throw` comment suppresses it | `prove-plugin.log` probe 2; probe 3 (removing a D5 comment fails) |
| The plugin does not fire in excluded files (`*.test.ts`, `*.contract.test.ts`, `http/test/**`, `notesRepositorySuite.ts`) or outside adapters | `prove-plugin.log` probes 4–8 (`no-adapter-throw diagnostics: 0`) |
| The plugin does not fire in `*.test.tsx` or `oidc/testManager.ts`, still fires in `oidc/oidcIdentity.ts`, and those two exclusions are what silence it | `prove-plugin.log` probes 10–12, `red-exclusions.log` |
| The lint sees only `throw` statements: `Promise.reject`, `biome-ignore-all` and plugin-wide `biome-ignore lint/plugin` get past it | `prove-plugin.log` probes 13–15; recorded in `HANDOFF.md` |
| Root plugins still apply in adapters | `prove-plugin.log` probe 9 |
| Step 7.4: no `throwIfAborted` in adapters | `throwIfAborted-grep.log` (no match, exit 1) |
| `pnpm code-check` exits 0, no warnings; test counts unchanged from `after-a4.log` (lib 6, components 34, use-cases 245, adapters 144, widgets 41, features 71, web 46) | `code-check.log` |

## Deviations

- **Review round 1 (REVIEW-1.md):** added the `*.test.tsx` and `oidc/testManager.ts` exclusions,
  probes 10–15, and `HANDOFF.md`.

- **The diagnostic message ends with the exact suppression comment**
  (`... saying why: // biome-ignore lint/plugin/no-adapter-throw: <why this is a bug>`). Biome
  prints a plugin diagnostic's category as just `plugin`, so the plan's wording alone would not name
  the plugin, which the DAG row's observable asks for. The plan's sentence is kept as the prefix.
- **`**/*.contract.test.ts` is not listed separately** in the override's exclusions: `!**/*.test.ts`
  already covers it (probe 5 proves it).
- **`pnpm test:slow` not run**: `packages/adapters/AGENTS.md` asks for it for `http/`,
  `shared/notesRepositorySuite.ts`, `shared/storedNote.ts` and the port; none is touched, and the
  three source edits are comments.

## Unverified

- Baseline: `check:lint` was run before the first edit (`baseline-lint.log`, exit 0), but the full
  `code-check` baseline was not; the test counts are compared against the orchestrator's
  `after-a4.log` (the commit this worktree starts from) instead.
