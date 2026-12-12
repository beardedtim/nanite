# Review 1: a5-docs-depcruise

VERDICT: CHANGES REQUESTED

The node is a docs node, so I checked every sentence it adds against `.dependency-cruiser.mjs` and
`biome.jsonc`, and probed the claims I doubted. I ran the probes with a3's `probe.sh` in a scratch
copy of the worktree, which I deleted afterwards. Two of the added sentences claim more than the
checks enforce. An agent that trusts them will write imports that pass `code-check`.

## Findings

### should-fix 1: `.docs/ARCHITECTURE.md:500-501` and `:479` promise a package.json allowlist that nothing enforces

The text: "every import resolves (`not-to-unresolvable`): a package may import only what its
`package.json` lists", and for deep imports, "Import its `index.ts` entry."

Two imports break the rule and still pass `check:deps` with exit 0:

| Probe file | Content | Result |
| --- | --- | --- |
| `packages/lib/probe.ts` | `import "prettier";` | `check:deps` exit 0, no rule. `prettier` is a root devDependency, not one of lib's. |
| `packages/widgets/probe.ts` | `export { ok } from "../lib/index.ts";` | `check:deps` exit 0, no rule. widgets doesn't list `@nanite/lib`. |

Failure scenario: an agent reads "Import its `index.ts` entry" and writes a relative import of
another package's `index.ts`. Or it imports a root devDependency (`vite`, `vitest`, `typescript`,
`prettier`, `@biomejs/biome`, `dependency-cruiser`) from a package. `code-check` passes, and the
doc told it this was impossible. `pnpm test` might pass too, so nothing would ever flag it.

Fix:
- Line 479: "Import the package by name (`@nanite/x`)." The rule's own message already says this:
  "Import from the package entry (@nanite/<layer>)".
- Lines 500-501: say what `not-to-unresolvable` catches, which is an import of a package that isn't
  installed for the importer, usually because its `package.json` doesn't list it. Then name the two
  gaps: root devDependencies resolve from every package, and a relative path into another package
  skips the `package.json` entirely.
- Optional: the "Package dependencies" bullet (`:464`), which predates this node, makes the same
  overclaim ("A layer can only resolve what its `package.json` lists"). So does line 89 ("fail when
  they resolve, not only when lint runs"). Fix or qualify them if they are close enough to the edit.

### should-fix 2: `.docs/ARCHITECTURE.md:502` says "the one type import dependency-cruiser lets through", but there are two

`export { type Note } from "@nanite/use-cases";` in `packages/widgets/probe.ts` passes `check:deps`
with no rule. dependency-cruiser counts it as type-only. Biome catches it with
`lint/style/useExportType`, not `useImportType`.

Failure scenario: someone tunes or turns off `useExportType`, thinking this bullet lists every Biome
rule that covers the type-only boundary. The inline `export { type X }` re-export then reaches
widgets, features or adapters unchecked. Under `verbatimModuleSyntax` it compiles to a side-effect
import of `@nanite/use-cases`.

Fix: name both forms and both rules. For example: "**Biome `useImportType` and `useExportType`**
catch the two type-only forms dependency-cruiser lets through: inline `import { type X }` and
`export { type X } from`. They ask for `import type` and `export type` instead, and `pnpm
check:lint` fails on their warnings."

### nit 1: `.docs/ARCHITECTURE.md:491`, "any entry that is not UI"

The phrase copies the Third-party table (`:112`), where "entry" means a catalog entry. In
Enforcement, two bullets above (`:479`), "entry" means a package's `index.ts`. The phrase is also
broader than the rules. `testcontainers-only-in-slow-tests` forbids Testcontainers in a service's
`src/`, though it is not UI. Suggest: "Services may use it: `oidc-client-ts-only-in-adapters`
checks apps and packages only."

### nit 2: `.docs/ARCHITECTURE.md:495-496`, "they reach the API"

"they" refers back to the contract tests through a clause about services. Write "the contract tests
reach the API through `createApi` …".

### nit 3: `MANUAL_TEST_STEPS.md` step 2 and the earlier run log disagree

`manual-steps-run.log`, step 2, shows three lines. The step expects four. `step2-rerun.log` has the
corrected four-line run, and `SUMMARY.md` cites it, so the evidence holds. Still, a reader who opens
`manual-steps-run.log` first sees a run that fails its own step. Add a line to the log pointing at
the rerun, or replace the step 2 section with the rerun.

## The Node/process bullet (deviation)

I agree with it. The old `noRestrictedImports` sub-bullets were the only place in Enforcement that
said services may use Node modules, `process` and `process.env`, and that the contract tests may use
Node modules. Without the new bullet, those facts would leave the document. `biome.jsonc` matches
what the bullet says:
- the `services/**` override turns off `noNodejsModules`, `noProcessGlobal` and `noProcessEnv`;
- the tooling-config override turns off the same three;
- the contract-test override turns off `noNodejsModules` only.

It is also consistent with plan Step A4.2, which keeps these overrides. It doesn't clash with the
"Browser code type-checks without Node's types" bullet; the two complement each other.

## Checked and sound

- **The import matrix.** Every ❌ and 🔷 cell, and every within-layer rule (widget→widget,
  feature→feature, app→app, service→service, packages→apps), has a rule in
  `.dependency-cruiser.mjs`. The bullet doesn't contradict the matrix, its 🧪 note, or the
  within-layer paragraph.
- **The type-only bullet.** `prove-all.log` fails value import, value re-export, `export *`,
  side-effect import, dynamic import and template-literal dynamic import, each by name. My probe
  showed `export type * from` passes, as the doc implies. A type query such as
  `typeof import("@nanite/use-cases")` fails `use-cases-type-only`. The doc doesn't promise it
  passes, so this is not a docs defect. `@nanite/use-cases` is a `devDependency` in adapters,
  widgets and features; I read the three `package.json` files.
- **Deep imports**, by name and by relative path, fail `no-deep-imports` (`prove-all.log`).
- **Services.** `not-to-services` exempts the `contractTests` regex, which matches the two documented
  globs. `service-standalone` covers `lib`, and its message starts "a service is standalone".
  `service-no-ui` covers UI, router, `@tiptap/*`, `react-markdown` and `remark-gfm`, as the bullet
  says.
- **Third-party packages by layer.** hono is forbidden in the contract tests: `hono-only-in-services`
  has no `pathNot`, and `createApi` is exported from `services/api/index.ts:4`. postgres and
  Testcontainers have the scopes the doc gives them. `oidc-client-ts` is checked in apps and
  packages only, which matches a3's hand-off (`oidc-in-service-probe.log`). The text keeps the
  `Identity` port reason and `createOidcManager`. Everything else Enforcement used to say is still
  there, apart from the override-replacing sentence and the GritQL bullet, which the plan deletes.
- **The React/UI bullet** adds lib to the layers that may not import React or UI libraries
  (`ui-libraries-not-in-ui-free-layers`). That is consistent with lib's "No React" row in the
  Third-party table.
- **E2.** `no-circular` and `not-to-unresolvable` are listed. Only the second one's gloss is wrong
  (should-fix 1).
- **"A broken rule fails with its name"** and **"don't run in the editor"** are true. Every probe
  prints `error <rule-name>:`.
- **`useImportType` on inline `import { type X }`.** `inline-type-check-lint.log` shows `check:lint`
  exit 1 through `--error-on-warnings`.
- **`README.md:17-18`** is accurate. `check:deps` is `depcruise apps packages services`, and
  `code-check` runs it.
- **Scope.**
  - The diff touches only Enforcement and the README.
  - The `no-adapter-throw.grit` bullet stays, as A5.1 asks. `.biome/no-adapter-throw.grit` doesn't
    exist yet; b7 adds it.
  - TESTING.md, CODING_WORKFLOW.md and ARCH_DIAGRAMS.md have no Biome-as-import-checker text, so
    leaving them unchanged is correct.
  - No ADR, per E3.
- **Hand-off.** The node needs no `HANDOFF.md`. b8's overlap with this node is already in the DAG
  (a5 → b8).
- **`pnpm code-check`.** I ran it in the worktree: exit 0, `✔ no dependency violations found (230
  modules, 738 dependencies cruised)`, and no warnings or diagnostics. `git status` was unchanged
  afterwards.
