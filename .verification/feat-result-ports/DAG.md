# DAG: ports return a Result, and only bugs throw

Plan: `.scratch/result-ports/PLAN.md` (revision 2). Feature branch: `feat/result-ports`.
Node branches: `feat/result-ports--<id>`, worktrees at `.worktrees/<id>`.

## Nodes

| id | Plan section | Builds | Files and packages | Observable result | Depends on |
| --- | --- | --- | --- | --- | --- |
| `a1-depcruise-ts` | A1 | dependency-cruiser 18.9.1 in the catalog and root devDependencies, with its own TypeScript 6.0.3 through `packageExtensions`; the R2 line in ARCHITECTURE.md | `pnpm-workspace.yaml`, `package.json`, `pnpm-lock.yaml`, `.docs/ARCHITECTURE.md` (Third-party packages) | `npx depcruise --info` shows ✔ `typescript@6.0.3` and ✔ `.ts`/`.tsx`; `tsc --version` in use-cases prints 7.0.2 | none |
| `a2-depcruise-config` | A2 | `.dependency-cruiser.mjs` with `forbidden: []` and the options; `check:deps` script in `code-check` | `.dependency-cruiser.mjs`, `package.json` (scripts), maybe `biome.jsonc` (tooling override) | `pnpm check:deps` exits 0 with no warning; `pnpm code-check` runs it | a1 |
| `a3-depcruise-rules` | A3 | Every import rule between packages, plus `no-circular` and `not-to-unresolvable` | `.dependency-cruiser.mjs` | `pnpm check:deps` passes on today's code, and fails with each rule's name on an import that breaks it | a2 |
| `a4-drop-biome-imports` | A4, and Step 1.6 (G3) | Deletes `use-cases-type-only.grit` and every `noRestrictedImports` block | `.biome/use-cases-type-only.grit`, `biome.jsonc` | `pnpm check:lint` and `check:deps` pass; a matrix, a third-party, a type-only and the `lib` rule each still fail by name through dependency-cruiser alone | a3, b1 |
| `a5-docs-depcruise` | A5 | Docs name dependency-cruiser as the import checker | `.docs/ARCHITECTURE.md` (Enforcement), `README.md`, maybe `.docs/CODING_WORKFLOW.md`, `.docs/ARCH_DIAGRAMS.md` | The docs no longer name Biome for import rules (grep) | a4 |
| `b1-lib` | Steps 1 and 2 (G4) | `@nanite/lib` with `Result`, `ok`, `err` and tests; the dependency in use-cases, adapters and web; every type parameter named `Result` renamed | `packages/lib/**`, `packages/{use-cases,adapters}/package.json`, `apps/web/package.json`, `pnpm-lock.yaml`, `.docs/ARCH_DIAGRAMS.md:47`, the eight files in Step 2 | `pnpm --filter @nanite/lib test` passes; `git grep -nE "<Result\b\|, Result>\|Result extends"` finds nothing | a1 |
| `b3-prepare-message` | Step 3 | `prepareMessage` returns `Result<PreparedMessage, SendRefusal>` | `packages/use-cases/chat/prepareMessage*.ts`, `packages/use-cases/index.ts`, `packages/use-cases/chat/testChat.ts`, `apps/web/src/state/useConversationsState.ts` | prepareMessage tests expect `ok`/`err`; the composer still sends and still refuses a blank Message in the app | b1 |
| `b4-notes-result` | Step 4 | `NotesRepository` returns `Result`; adapters, suites, contract test, fakes, use-cases and app fixtures follow | `packages/use-cases/notes/**`, `packages/use-cases/index.ts`, `packages/adapters/{http,storage,memory,shared}/**`, `apps/web/test/**` (notes), `.docs/ARCHITECTURE.md` (example) | Suites expect `err` by `kind`; `pnpm test:slow` passes; blocked localStorage shows "Could not load your notes." | b1 |
| `b5-identity-result` | Step 5 | `Identity` returns `Result`; oidc and in-memory adapters, fakes and use-cases follow; `signOut` yields `signedOut` first | `packages/use-cases/identity/**`, `packages/use-cases/index.ts`, `packages/adapters/{oidc,memory}/**` (identity) | Identity tests expect `err` by `kind`; a throwing `endSession` gives `signedOut` then `sessionFailed` | b1 |
| `b6-assistant-result` | Step 6 | `ReplyChunk` gains `failed`; aborts end the stream; `sendMessage` reports a `failed` chunk | `packages/use-cases/chat/**`, `packages/use-cases/index.ts`, `packages/adapters/memory/scriptedAssistant*.ts`, `echoScript*`, `apps/web/test/assistantFakes.ts` | A `failed` chunk shows the failed-Reply message; Stop on a quiet-ending Assistant ends in Stopped | b1, b3 |
| `b7-adapter-throw-lint` | Step 7 | `.biome/no-adapter-throw.grit`, its override, `biome-ignore` at each D5 site | `.biome/no-adapter-throw.grit`, `biome.jsonc`, the three D5 adapter files | `pnpm check:lint` passes; an unmarked `throw` in an adapter fails it | a4, b4, b5, b6 |
| `b8-docs-sweep` | Step 8 | Doc comments, ARCHITECTURE "Ports and failures", TESTING "Failures at a port", ADR 0004 check | doc comments in `packages/{use-cases,adapters}`, `apps/web/src`; `.docs/ARCHITECTURE.md`, `.docs/TESTING.md`, ADR 0004 | The Step 8.1 grep finds no doc comment that describes a rejection for an expected failure | b7, a5 |

Step 9 (verify the whole) is the orchestrator's own work, not a node.

## Edges

- a1 → a2: a2 runs `depcruise`, which a1 installs.
- a2 → a3: a3 fills the `forbidden` list in the config a2 creates.
- a3 → a4: a4 removes Biome's rules only once dependency-cruiser's are proven to bite.
- b1 → a4: a4 proves the `lib` rule on the real `packages/lib` (G3).
- a4 → a5: a5 documents the state a4 leaves (Biome holds no import rules).
- a1 → b1: both change `pnpm-lock.yaml` (and b1 adds dependencies), which conflicts on merge.
- b1 → b3, b4, b5, b6: each imports `Result`, `ok` and `err` from `@nanite/lib`, and relies on b1's renames to import `Result` without a clash.
- b3 → b6: both edit `packages/use-cases/chat/testChat.ts`, and b6's chat tests run through the helper that calls `prepareMessage`.
- a4 → b7: both edit `biome.jsonc` overrides.
- b4, b5, b6 → b7: the lint passes only once every expected-failure `throw` in the adapters returns `err`, and the D5 sites it marks are the ones those nodes leave.
- b7 → b8: b8 sweeps the comments of the final code.
- a5 → b8: both edit `.docs/ARCHITECTURE.md` near each other (Enforcement, Ports and failures).

Add-only shared files, merged by hand, not edges: `packages/use-cases/index.ts` exports (b3, b4, b5, b6); `.docs/ARCHITECTURE.md` in separate sections (a1, b4).

## Waves (forecast)

1. a1-depcruise-ts
2. a2-depcruise-config, b1-lib
3. a3-depcruise-rules, b3-prepare-message, b4-notes-result, b5-identity-result
4. a4-drop-biome-imports, b6-assistant-result
5. a5-docs-depcruise, b7-adapter-throw-lint
6. b8-docs-sweep

## As it ran

Every node merged with `--no-ff` in this order, each followed by `pnpm install` and a clean
`pnpm code-check` on the feature branch (`after-<node>.log`):

a1 → a2 → b1 → b3 → a3 → b5 → b4 → b6 → a4 → b7 → a5 → b8.

| Node | Review rounds | Orchestrator acceptance |
| --- | --- | --- |
| a1-depcruise-ts | 1 | all PASS |
| a2-depcruise-config | 2 (step 4's revert used `git checkout` on an untracked file) | all PASS |
| b1-lib | 2 (evidence nits; my run found steps 4–5 proved nothing under `pnpm exec`, G7) | all PASS on second run |
| b3-prepare-message | 1 | all PASS |
| a3-depcruise-rules | 2 (`@types/react` slipped past the UI rules) | all PASS |
| b5-identity-result | 2 (nits); "says it was incomplete" replaced by the user's decision G8 | all PASS |
| b4-notes-result | 2 (our own `JSON.stringify` inside the outage catch, twice) | step 4's Expect stale, fixed; all PASS |
| b6-assistant-result | 1 | all PASS |
| a4-drop-biome-imports | 1 | all PASS |
| b7-adapter-throw-lint | 2 (nits: `*.test.tsx`, `testManager.ts`, hand-off) | all PASS |
| a5-docs-depcruise | 2 (an allowlist claim nothing enforced; one of two type-only forms) | all PASS |
| b8-docs-sweep | 3 ("one catch" false for sendMessage; wording) | all PASS |

Edges added during the run: none. Merge conflicts: none (`packages/use-cases/index.ts` merged
cleanly each time).
