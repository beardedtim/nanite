# Review 2: a5-docs-depcruise

VERDICT: APPROVE

I re-checked every round-1 finding and every sentence that changed since round 1. I re-ran the new
probes in a scratch copy of the worktree with a fresh git repo, then deleted the copy. All five
round-1 findings are fixed, and every changed sentence matches what the probes show. There are no new
findings.

## Round-1 findings

- **should-fix 1 (an allowlist that nothing enforces): resolved.**
  - "Package dependencies" now credits Biome `noUndeclaredDependencies` and dependency-cruiser
    `not-to-unresolvable` with what each actually catches. It names both gaps and ends with
    "Import a package by name".
  - The deep-imports line now says "Import the package by name (`@nanite/x`)".
  - The `not-to-unresolvable` sub-bullet says the check fails an import of a package "that isn't
    installed for the importer, usually because its `package.json` doesn't list it". It points back
    to "Package dependencies" for what the check misses.
  - Line 89's Why now reads "an unlisted workspace package fail[s] to resolve". That is true: the
    workspace packages are hoisted only into `node_modules/.pnpm/node_modules`, which normal
    resolution from a package doesn't reach.
  - My probes reproduce each claim:

    | Probe | `check:deps` | `check:lint` |
    | --- | --- | --- |
    | `import "prettier"` in lib | exit 0 | exit 1, `noUndeclaredDependencies` only |
    | `import type { Result } from "@nanite/lib"` in widgets | exit 1, `not-to-unresolvable` | exit 1, `noUndeclaredDependencies` (also `noMagicNumbers`, from my probe's content) |
    | `import { ok } from "../lib/index"` in widgets | exit 0 | exit 0, the gap the doc names |

    `gap-check-types.log` backs the `check:types` part: the extensionless form passes, and the
    `.ts`-suffixed form fails with TS5097.
  - The relative-path gap is handed off in `HANDOFF.md` with a concrete rule sketch. The plan's
    follow-ups are the orchestrator's to update.
- **should-fix 2 (only one type-only form named): resolved.** The bullet now names
  `useImportType` and `useExportType` and both forms. My probe of `export { type Note } from
  "@nanite/use-cases"` in widgets gave `check:deps` exit 0 and `check:lint` exit 1 with
  `lint/style/useExportType`.
- **nit 1 ("any entry that is not UI"): resolved.** It now reads "Services may use it:
  `oidc-only-in-adapters` checks apps and packages only." That matches the rule's
  `from.path "^(apps|packages)/"`.
- **nit 2 ("they reach the API"): resolved.** It now reads "The contract tests reach the API through
  `createApi` …".
- **nit 3 (step 2 evidence): resolved.** `manual-steps-run.log` is one fresh run of steps 1–7, and
  `SUMMARY.md` cites it.

## Other checks this round

- **Manual steps.** Setup defines `$E`. Steps 6 and 7 are single commands, and each Expect matches
  both the saved run and my run.
- **Probe script.** `lint-and-deps-probe.sh` refuses to overwrite an existing file and checks that
  `git status` is unchanged. In my runs it left the tree clean each time.
- **SUMMARY.md** claims only what its evidence files show. The diff now has two hunks, line 86 and
  Enforcement, and `SUMMARY.md` says so.
- **Unchanged since round 1.** The sentences I found sound in round 1 haven't changed: the import
  matrix, type-only, deep imports, services, third-party scopes, React/UI, the Node/process bullet
  (deviation still endorsed), README and scope. Nothing contradicts the import matrix, the
  Third-party section or the services section.
- **`pnpm code-check`** in the worktree: exit 0, `✔ no dependency violations found (230 modules, 738
  dependencies cruised)`, no warnings or diagnostics. `git status` was unchanged afterwards.
