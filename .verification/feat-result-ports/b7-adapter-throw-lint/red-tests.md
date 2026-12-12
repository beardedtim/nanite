# Red tests: no-adapter-throw

The "test" is the lint itself. Every probe is in `prove-plugin.sh`, output in `prove-plugin.log`;
each backs up the file it edits, restores it, and checks it with `cmp` (`restored: byte-identical`).

| Behaviour | Deliberate bug | Result |
| --- | --- | --- |
| An unmarked `throw` in an adapter fails `check:lint` | append `export function probe(): never { throw new Error("probe"); }` to `packages/adapters/system/clock.ts` | `exit=1`, `packages/adapters/system/clock.ts:9:3 plugin` / `× Return an err of the port's error type. Throw only for a bug, with a biome-ignore comment saying why: // biome-ignore lint/plugin/no-adapter-throw: <why this is a bug>` |
| Each D5 `biome-ignore` is what keeps lint green | delete the comment above the empty-prefix throw in `packages/adapters/storage/localStorageNotesRepository.ts` | `exit=1`, diagnostic at `localStorageNotesRepository.ts:97:5` |
| Before any comment, the plugin flags exactly the three D5 sites | the state before the comments were added | `lint-before-ignores.log`: `Found 3 errors.` at `inMemoryNotesRepository.ts:9:5`, `scriptedAssistant.ts:101:5`, `localStorageNotesRepository.ts:97:5` |
| `*.test.tsx` and `oidc/testManager.ts` are excluded by the override, not by accident | remove `"!**/*.test.tsx"` and `"!packages/adapters/oidc/testManager.ts"` from `biome.jsonc`, put a top-level throw in a new `system/probe.test.tsx` and in `oidc/testManager.ts` | `red-exclusions.log`: plugin diagnostics at `testManager.ts:109:3` and `probe.test.tsx:3:3`; with the exclusions back, probes 10 and 11 give 0 |

Restore check: all fifteen probes print `restored: byte-identical` (probe 10 `restored: removed`); `red-exclusions.log` ends the same way; `git status --short` afterwards
lists only this node's intended changes.
