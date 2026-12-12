# Manual test steps: every import rule in dependency-cruiser (node a3-depcruise-rules)

## Setup

Run everything from the worktree root (or the repo root once merged):

```sh
cd /home/mothew/Projects/nanite/.worktrees/a3-depcruise-rules
pnpm install --frozen-lockfile   # already done if node_modules exists
git status --short               # note what it prints; every step below must leave it the same
```

`E=.verification/feat-result-ports/a3-depcruise-rules` in the commands below.

Each probe step runs `prove-all.sh <rule>`. For each probe it creates a temporary file that breaks
the rule (folders too, if needed), runs `pnpm check:deps`, prints the file, the errors, the rule
names seen and `PASS`/`FAIL`, then removes the file and checks `git status` is unchanged
(`tree restored: ...`). Any `FAIL` or `TREE NOT RESTORED` fails the step. The script exits 0 only
when every probe passed.

`packages/lib` does not exist on this base; the lib probes create `packages/lib/` and remove it.

## Steps

1. `pnpm check:deps; echo "exit=$?"`
   **Expect:** `✔ no dependency violations found (224 modules, 701 dependencies cruised)` and
   `exit=0`. (224 = 190 of our modules + 8 Node built-ins + 26 third-party packages; see
   SUMMARY.md "Deviations" for why it is no longer 198.)

2. Layer matrix: `bash $E/prove-all.sh components-not-to-use-cases; echo "exit=$?"`
   **Expect:** two probes, both `PASS`: an `import type` from bare `@nanite/use-cases` (rules seen
   include `components-not-to-use-cases`, plus `not-to-unresolvable`), and a relative
   `../use-cases/index` (only `components-not-to-use-cases`). Last line
   `probes passed=2 failed=0`, `exit=0`.

3. Widget to widget, relative: `bash $E/prove-all.sh widget-not-to-other-widget; echo "exit=$?"`
   **Expect:** the probe `packages/widgets/composer/probe.ts` with `import "../note-list/NoteList";`,
   `error widget-not-to-other-widget: packages/widgets/composer/probe.ts → packages/widgets/note-list/NoteList.tsx`,
   `PASS`, `probes passed=1 failed=0`, `exit=0`.

4. Deep imports: `bash $E/prove-all.sh no-deep-imports; echo "exit=$?"`
   **Expect:** three `PASS`: bare `@nanite/use-cases/notes/events`, relative
   `../use-cases/notes/events` from widgets, and `apps/web` reaching
   `packages/components/markdown/Markdown`. Each shows `no-deep-imports` in "rules seen".
   `probes passed=3 failed=0`.

5. Third-party, resolved and bare: `bash $E/prove-all.sh postgres-only-in-services; echo "exit=$?"`
   **Expect:** two `PASS`. The adapters probe's error points at
   `node_modules/.pnpm/postgres@…/node_modules/postgres/…` (resolved: adapters lists `postgres` as a
   devDependency) with only `postgres-only-in-services`; the `apps/web` probe shows bare `postgres`
   with `postgres-only-in-services` and `not-to-unresolvable`. `probes passed=2 failed=0`.

6. Type-only, every form: `bash $E/prove-all.sh use-cases-type-only; echo "exit=$?"`
   **Expect:** eight `PASS`, each with `use-cases-type-only` in "rules seen": in widgets a value
   import, a value re-export (`export { notesReducer } from`), `export * from`, a side-effect
   import, a dynamic `import("@nanite/use-cases")` and a template-literal dynamic import; then a
   value import in features and in adapters. `probes passed=8 failed=0`.

7. Inline `import { type X }`: `bash $E/prove-all.sh --inline-type; echo "exit=$?"`
   **Expect:** `check:deps exit=0`, `rules seen: (none)` (dependency-cruiser counts it as
   type-only), then `biome lint exit=1` and `biome rules seen: lint/style/useImportType`
   (`useImportType` stays after a4 removes the GritQL plugin).
   `PASS`, `probes passed=1 failed=0`.

7a. A type import that resolves through `@types/react`:
   `bash $E/prove-all.sh ui-libraries-not-in-ui-free-layers; echo "exit=$?"`
   **Expect:** five `PASS`. The last one prints
   `link: packages/use-cases/node_modules/@types/react -> …/@types/react`, then
   `error ui-libraries-not-in-ui-free-layers: packages/use-cases/probe.ts → node_modules/.pnpm/@types+react@19.3.3/node_modules/@types/react/index.d.ts`
   and `tree restored: git status unchanged, probe files and link gone`. Afterwards
   `ls packages/use-cases/node_modules` shows only `typescript vite vitest zod`.
   `probes passed=5 failed=0`. (`prove-all.sh service-no-ui` does the same for `services/api`.)

8. Every rule, and the allowed imports: `bash $E/prove-all.sh; echo "exit=$?"`
   **Expect:** `probes passed=69 failed=0`, `exit=0`. Every one of the 26 rules appears under some
   `=== expect:` line; the seven `(no rule)`/`--inline-type` probes (type imports in widgets, a
   widget importing its own files, contract tests importing `postgres`, Testcontainers and
   `@nanite/service-api`, a service test importing Testcontainers, the app importing `wouter` and
   use-case values) show `rules seen: (none)`. Takes about 4 minutes.

9. The old `exclude` hid resolved third-party imports: `bash $E/old-exclude-probe.sh`
   **Expect:** with the committed config, `error postgres-only-in-services: packages/adapters/probe.ts → node_modules/.pnpm/postgres@4.3.0/…`
   and `exit=1`; with a2's exclude, `✔ no dependency violations found` and `exit=0`; then
   `tree restored`.

10. `git status --short`
    **Expect:** the same as in Setup.

## Not covered

- The `lib` rule against the real `packages/lib` package: node a4 does that once b1 lands. The
  probes here create a temporary `packages/lib/probe.ts`.
- Biome's own import rules: still in place (a4 removes them). These steps judge only
  `pnpm check:deps`.
- The import rules inside an app (router only in routes/shell/screens, screens not importing
  screens): out of scope (R4).
