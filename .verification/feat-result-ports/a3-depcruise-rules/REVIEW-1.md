# Review 1: a3-depcruise-rules

VERDICT: CHANGES REQUESTED

## Findings

### should-fix

1. **`.dependency-cruiser.mjs:17-18` (`thirdParty()`): a type import of React that resolves through
   `@types/react` passes every UI rule, though Biome catches it today.**
   When a package can see `@types/react` but not `react`, the import resolves to
   `node_modules/.pnpm/@types+react@19.3.3/node_modules/@types/react/index.d.ts`. In that path,
   `react` comes after `@types/`, not straight after `/node_modules/`, so `thirdParty("react")` does
   not match it.
   - **Failure scenario:** someone writes `import type { ReactNode } from "react"` in
     `packages/use-cases`. To make `tsc` pass, they add `@types/react` to its devDependencies (the
     fix TypeScript itself suggests).
   - **Proof:** I put a temporary symlink at `packages/use-cases/node_modules/@types/react` pointing
     into the store, then added that import.
     - `depcruise apps packages services` printed `✔ no dependency violations found`.
     - The JSON shows `react → node_modules/.pnpm/@types+react@19.3.3/node_modules/@types/react/index.d.ts`,
       with `couldNotResolve: false`.
     - On the same file, Biome reports `lint/style/noRestrictedImports` ("use-cases and adapters
       are UI-free…"). Biome matches the specifier, so it flags the import whatever
       `package.json` lists.
     - After a4 removes Biome's rule, nothing would catch this import.
     - The same gap covers `react-dom` through `@types/react-dom`, and `service-no-ui` in services.
     - I removed the symlink and probe afterwards; `git status` was unchanged.
   - **Fix:** add `@types/` to the prefix alternation, e.g.
     `(^|^@types/|/node_modules/|/node_modules/@types/|/node_modules/\\.pnpm/[^/]+/node_modules/)`.
     There is no nested repetition, so dependency-cruiser's safe-regex check still passes. Then:
     - add a probe to `prove-all.sh` that does this (the symlink trick works and leaves `git status`
       clean);
     - add `@types/react-dom` and `@types/react-markdown`-style negatives to
       `third-party-negatives.log`, i.e. show that `thirdParty("react")` doesn't match
       `@types/react-dom`.

### nit

2. **`HANDOFF.md:13`**: "it no longer also shows `lint/plugin`" suggests the `--inline-type` probe
   shows `lint/plugin` today. It doesn't: `probe.sh` greps `lint/[A-Za-z]+/[A-Za-z-]+`, which needs
   three segments, so a plugin diagnostic is never printed. My run prints only
   `biome rules seen: lint/style/useImportType`. Reword it, or widen the grep. (MANUAL_TEST_STEPS
   step 7's parenthetical says the same, but its Expect lines are right.)
3. **`.dependency-cruiser.mjs` (`oidc-only-in-adapters` comment)**: "The OIDC client belongs to
   @nanite/adapters." is not quite true, because services may use it (deviation 5). It's fine as
   wording carried over from Biome; HANDOFF already tells a5 to describe the scope accurately.

## Deviations judged

- **1 (`exclude` anchored to our own folders): right, and needed.** I reran `old-exclude-probe.sh`:
  - With a2's exclude, `import "postgres"` in adapters passes (`199 modules, 475 dependencies`).
  - With the new exclude, it fails with `postgres-only-in-services` on the resolved store path.

  The new value still drops `apps/web/dist`, per-package `node_modules` and `.verification`. The
  own-module count is 190, the same as the tracked `.ts`/`.tsx` files under apps/packages/services,
  so no stray or generated files get cruised. Later nodes can still build on it.
- **2 (alternation instead of the nested optional group):** right. Same meaning, accepted by the
  safe-regex check.
- **3, 4:** fine.
- **5 (scope kept as Biome's):** acceptable.
  - On wouter, TipTap and Markdown, services are as strict as the plan, through `service-no-ui`.
  - The only gap against the plan's literal wording is `oidc-client-ts` in services. ARCHITECTURE's
    services row ("any entry that is not UI") allows it, and Biome never banned it.
  - Testcontainers widened from `services/api/…` to `services/*/…`, matching the plan.
- **6:** fine. The import is forbidden anyway.

## Biome parity: what I checked

I went through every `noRestrictedImports` override and `use-cases-type-only.grit`, one by one,
against the rules. Each Biome ban maps to a rule that covers at least the same files:

| Biome ban | Rule |
| --- | --- |
| `apps/**` + `packages/**` base: service-api, hono, postgres, Testcontainers, deep, oidc, TipTap, Markdown | `not-to-services`, `hono-only-in-services`, `postgres-only-in-services`, `testcontainers-only-in-slow-tests`, `no-deep-imports`, `oidc-only-in-adapters`, `tiptap-only-in-components`, `markdown-only-in-components` |
| components | the base bans above, plus `router-only-in-apps` and `components-not-to-use-cases` (types too) |
| widgets and features | the base bans above, plus wouter |
| use-cases and adapters | the base bans above, plus the UI group; adapters drop the oidc ban |
| contract tests | wouter, hono, deep, TipTap, Markdown, UI; postgres, Testcontainers and service-api allowed |
| services | `@nanite/*`, the UI group, Testcontainers outside slow tests |
| grit type-only | `use-cases-type-only` |

dependency-cruiser is stricter than Biome in some places:

- `lib` gets the UI, router and server bans;
- relative imports across packages are caught;
- `require` is caught;
- any `@nanite/service-*` is caught.

That stricter scope matches ARCHITECTURE.md.

Extra probes I ran (all via `probe.sh`, tree restored each time):

- Type-only edge cases:
  - `import type` plus a separate value import of `@nanite/use-cases` in one widget file fires
    (they are separate dependencies, so `type-only` on one doesn't hide the other);
  - inline-mixed `import { type Note, notesReducer }` fires;
  - type plus value re-export fires;
  - `export type * from` passes, which is correct.
- Contract tests:
  - `packages/adapters/http/test/…` ← `react` fires `ui-libraries-not-in-ui-free-layers`;
  - `….contract.test.ts` ← `wouter` fires `router-only-in-apps`.
- Third-party bans:
  - features ← `hono/jsx` fires `hono-only-in-services`;
  - use-cases ← type import of `oidc-client-ts` fires `oidc-only-in-adapters`;
  - a non-test file in `services/api/` ← `testcontainers` fires;
  - `services/api/test/…` ← `@tiptap/core` fires `service-no-ui`;
  - adapters ← dynamic `import("postgres")` (resolved) fires.
- Workspace imports:
  - app ← bare `@nanite/service-api` fires `not-to-services`;
  - adapters ← `import type` from `@nanite/widgets` fires;
  - widgets ← `import type` from `../adapters/index` fires `widgets-not-to-higher-layers`.

Red-tests spot-check: I reproduced `oidc-only-in-adapters`, all three `service-standalone` probes
and both `testcontainers-only-in-slow-tests` probes with `prove-all.sh <rule>`. All PASS by name.
I also ran manual steps 7 (`--inline-type`) and 9 (`old-exclude-probe.sh`): output as described.

## Check command

`timeout 300 pnpm code-check`:

- **First run: exit 1.** All 4 `packages/widgets` browser suites failed with "Failed to fetch
  dynamically imported module". That is Vite/browser flakiness under concurrent worktree runs; this
  node changes no code that those tests load.
- **Rerun: exit 0.**
  - `✔ no dependency violations found (224 modules, 701 dependencies cruised)`.
  - Tests: use-cases 235, components 34, adapters 128, widgets 41, features 71, web 46. These match
    SUMMARY.

## Sound

- The diff touches only `.dependency-cruiser.mjs` and the evidence folder, which is in scope.
- 26 rules, all `error`, grouped in ARCHITECTURE.md's order.
- `$1`/`$2` group substitutions work: intra-widget, intra-feature and own-package imports pass on
  today's code.
- E2 rules are present.
- SUMMARY's claims match the evidence logs.
- MANUAL_TEST_STEPS are runnable as written.
- HANDOFF covers a4's lib proof and a5's module-count and scope notes.
