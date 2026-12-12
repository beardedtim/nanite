# REVIEW-1: b7-adapter-throw-lint

VERDICT: APPROVE

## Findings

No blockers or should-fix findings.

- **nit**: `biome.jsonc:197`. The override excludes only `**/*.test.ts`, but `packages/adapters/vitest.config.ts` also runs `**/*.test.tsx` as tests. I probed this: a `throw` in `packages/adapters/system/probe.test.tsx` is flagged. No `.tsx` file exists in adapters, and adapters must not contain React, so this is unlikely to come up. If it does, someone will have to add a `biome-ignore` to a test file. Adding `"!**/*.test.tsx"` would make the exclusion match the vitest `include`.
- **nit**: `packages/adapters/oidc/testManager.ts`. This is test support (only `oidcIdentity*.test.ts` import it, and `index.ts` doesn't export it), but the lint covers it. It has no `throw` today; it uses `Promise.reject`, so lint passes. A later `throw` added to this fake would need a `biome-ignore` comment, even though test support is meant to be outside the lint (ARCHITECTURE.md: "outside tests"). I accept it as written: it is the conservative choice and the plan's globs did not name the file. Excluding it is an option.
- **nit**: `MANUAL_TEST_STEPS.md` "Not covered" and the missing `HANDOFF.md`. "Not covered" lists `Promise.reject` and `throwIfAborted` but leaves out the larger gap: a callee that throws, such as `JSON.parse`, `structuredClone`, `Storage.setItem`, `fetch` or an SDK call that isn't wrapped. That throw escapes an adapter with no `throw` statement in it, so the lint can't see it. b8 is rewording the ARCHITECTURE Enforcement bullet ("only this plugin stops an adapter from throwing anyway"), so a one-line hand-off note to b8 would stop it from claiming more than the plugin does.
- **nit (Biome behaviour, nothing to change in this node)**: `// biome-ignore-all lint/plugin/no-adapter-throw: …` at the top of a file and the plugin-wide `// biome-ignore lint/plugin: …` also silence the rule; I probed both. A reviewer has to spot these. Biome offers no way to forbid them.

## What the lint can and can't see (probed in a scratch copy, since deleted)

**Flagged:** every `throw` statement I tried in an adapter source file. That covers a block-bodied arrow, a `throw` in an IIFE arrow inside an expression-bodied arrow, a nested function declaration, a class method, a static method, a getter, an `async` function, a generator, a re-throw `throw e` in a `catch`, an unbraced `if (…) throw …`, and a module top-level `throw`. Values thrown included `new Error`, `new TypeError`, a string, a number, an object literal and `undefined`. It also flags `.tsx` and `.mjs` files under adapters.

**Not flagged** (no `JsThrowStatement`):
- `Promise.reject(…)`
- `new Promise((_, rej) => rej(…))`
- `await Promise.reject(…)`
- `signal.throwIfAborted()`
- `JSON.parse(…)` and `structuredClone(…)`, which throw from the callee

Any library call that throws and isn't wrapped is the same: it escapes the adapter, and the lint can't see it. Today the only `Promise.reject` in the lint's scope is in `oidc/testManager.ts` (test support). `throwIfAborted` is absent (`git grep` exit 1). `JSON.parse` in `localStorageNotesRepository.ts:42` and `httpNotesRepository.ts:68` sits inside a `try/catch`.

## Glob coverage: every file under `packages/adapters`

| File | In lint scope? | Right? |
| --- | --- | --- |
| `http/httpNotesRepository.ts` | yes | yes, adapter source |
| `http/httpNotesRepository.contract.test.ts` | no (`*.test.ts`) | yes |
| `http/test/database.ts`, `http/test/globalSetup.ts` | no (`http/test/**`) | yes, test support (`globalSetup.ts:29` throws) |
| `index.ts` | yes | yes |
| `memory/inMemoryIdentity.ts`, `memory/inMemoryNotesRepository.ts`, `memory/scriptedAssistant.ts` | yes | yes |
| `memory/*.test.ts` (5 files) | no | yes |
| `oidc/oidcIdentity.ts`, `oidc/oidcManager.ts`, `oidc/toSignedInUser.ts` | yes | yes |
| `oidc/testManager.ts` | yes | test support, see nit |
| `oidc/*.test.ts` (4 files) | no | yes |
| `shared/notesRepositorySuite.ts` | no | yes, test support (`:22` throws) |
| `shared/storedNote.ts` | yes | yes |
| `storage/localStorageNotesRepository.ts` | yes | yes |
| `storage/localStorageNotesRepository.test.ts` | no | yes |
| `system/clock.ts`, `system/ids.ts` | yes | yes |
| `system/clock.test.ts`, `system/ids.test.ts` | no | yes |
| `vitest.config.ts` | yes | harmless; no `throw` |
| `AGENTS.md`, `package.json`, `tsconfig*.json` | not JS, so the plugin doesn't run | yes |

## D5 reasons

- `inMemoryNotesRepository.ts:9` (`seeded`). The only non-test caller, `apps/web/test/renderApp.tsx:81`, is test support, so "the seed is the test's own data" is accurate.
- `scriptedAssistant.ts:101` (`parseSteps`). The script is a function written in code. `echoScript`, the one used in production (`apps/web/src/main.tsx:39`), always emits valid steps whatever the User types: a single leading `start` and string `say`s. So an invalid script is a bug in the caller, as the reason says.
- `localStorageNotesRepository.ts:97` (empty prefix). This is a wiring error caught when the repository is created. The reason is accurate.

Each reason says why the throw is a bug, as ARCHITECTURE.md's MUST NOT requires.

## Diagnostic message

`× Return an err of the port's error type. Throw only for a bug, with a biome-ignore comment saying why: // biome-ignore lint/plugin/no-adapter-throw: <why this is a bug>`. Biome prints the category as just `plugin`, so ending the message with the exact suppression comment is the only place the rule's name appears. The deviation from the plan's wording is justified and keeps the plan's sentence as its prefix. The message is clear.

## Checked and sound

- **Scope.** The node's DAG row asks for the plugin, the override and the three D5 comments, and that is all the diff contains. The override goes in `overrides` after the use-cases one, which a4's hand-off note allows. Leaving out the separate `**/*.contract.test.ts` exclusion is fine, because `**/*.test.ts` covers it (probe 5).
- **Red tests.** I reproduced three in a scratch copy:
  1. An unmarked `throw` appended to `system/clock.ts` gives `clock.ts:9:3 plugin`, `Found 1 error`.
  2. Stripping all three `biome-ignore` comments gives exactly the three D5 sites (`:9:5`, `:101:5`, `:97:5`), `Found 3 errors`.
  3. Taking a D5 file out of the plugin's scope makes Biome report the left-behind comment as `suppressions/unused` (a warning, which fails `--error-on-warnings`). So a stale suppression can't linger.
- **Manual steps.** I ran step 3 (exactly three `git grep` lines) and step 4 (`throwIfAborted`: no match, exit 1); both match. Step 1's `Checked 257 files` matches my run. Step 2's expectations match `prove-plugin.log`, and every probe in that log reports `restored: byte-identical`.
- **SUMMARY.md.** Each claim is backed by its log. I found no overclaim.
- **`timeout 300 pnpm code-check`** in the worktree exits 0. Lint: `Checked 257 files … No fixes applied.` with no diagnostics. `check:deps`: 230 modules, no violations. Test counts: lib 6, components 34, use-cases 245, adapters 144, widgets 41, features 71, web 46, all passing and unchanged from `after-a4.log`.
- **Worktree.** `git status` afterwards shows only the node's intended changes plus this review.
