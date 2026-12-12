# Manual test steps: lint against `throw` in adapters

## Setup

From the repo root (this node's worktree), with dependencies installed (`pnpm install`).
No app or server is needed.

## Steps

1. Run `pnpm check:lint`.
   **Expect:** exit 0, last line `Checked 257 files ... No fixes applied.` and no diagnostics.

2. Run `bash .verification/feat-result-ports/b7-adapter-throw-lint/prove-plugin.sh`
   (takes about 1 min; it edits one file per probe and restores it, printing
   `restored: byte-identical` after each).
   **Expect**, per probe (compare with `prove-plugin.log` in the same folder):
   - 1: `check:lint exit=1`, a `packages/adapters/system/clock.ts:9:3 plugin` diagnostic whose
     message names `lint/plugin/no-adapter-throw`, `no-adapter-throw diagnostics: 1`.
   - 2: the same throw with a `biome-ignore lint/plugin/no-adapter-throw` comment: `exit=0`,
     `no-adapter-throw diagnostics: 0`.
   - 3: removing the D5 comment in `localStorageNotesRepository.ts`: `exit=1`, a diagnostic at
     `localStorageNotesRepository.ts:97:5`.
   - 4–8: a throw in `*.test.ts`, `*.contract.test.ts`, `http/test/**`,
     `shared/notesRepositorySuite.ts`, and outside adapters (`packages/use-cases/index.ts`):
     `no-adapter-throw diagnostics: 0` each. 5–8 exit 1 only because of an unrelated info rule
     on the appended code (`noExcessiveLinesPerFile` or `useExportsLast`), shown in the output.
   - 9: `vi.spyOn` in an adapter still gets the root `no-module-mocks` diagnostic (the override
     adds a plugin, it doesn't replace the root ones).
   - 10: a throw in a new `packages/adapters/system/probe.test.tsx`: `exit=0`,
     `no-adapter-throw diagnostics: 0`, then `restored: removed`.
   - 11: a throw in `oidc/testManager.ts` (test support): `no-adapter-throw diagnostics: 0` (exit 1
     only from `useExportsLast`).
   - 12: a throw in its sibling `oidc/oidcIdentity.ts`: `exit=1`, `no-adapter-throw diagnostics: 1`.
   - 13–15 show the gaps listed under "Not covered": `Promise.reject`, a file-wide
     `biome-ignore-all lint/plugin/no-adapter-throw` and a plugin-wide `biome-ignore lint/plugin`
     each give `exit=0`, `no-adapter-throw diagnostics: 0`.
   - After the run, `git status --short` shows no change to any file the script touched.

3. Run `git grep -n no-adapter-throw packages/adapters`.
   **Expect:** exactly three lines, in `memory/inMemoryNotesRepository.ts` (`seeded`),
   `memory/scriptedAssistant.ts` (`parseSteps`) and `storage/localStorageNotesRepository.ts`
   (empty prefix), each with a reason saying why the throw is a bug.

4. Run `git grep -n throwIfAborted packages/adapters; echo exit=$?`.
   **Expect:** no matches, `exit=1`.

## Not covered

The plugin sees only `throw` statements, so these are not checked (probes 13–15 show three):

- `Promise.reject(...)`, or a `new Promise` whose executor calls `reject`.
- `signal.throwIfAborted()` (step 4 checks it by grep instead).
- A callee that throws, called without a `try`/`Result` around it: `JSON.parse`, `structuredClone`,
  `Storage` methods, `fetch`, SDK calls.
- A file-wide `// biome-ignore-all lint/plugin/no-adapter-throw` or a plugin-wide
  `// biome-ignore lint/plugin` comment silences it.
