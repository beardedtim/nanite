# Manual test steps: browser tests stay green when several runs share the machine

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/fix-browser-tests-under-load/evidence.tar.xz -C .verification/fix-browser-tests-under-load`.

## Setup

From the repo root: `pnpm install`, and Chromium for the tests (`task browsers`) once per machine.
Run each step with no other test run going on the machine. Step 5 needs Docker.

## Steps

1. `bash .verification/fix-browser-tests-under-load/concurrent-runs.sh 6; echo "exit=$?"`
   **Expect:** `0 of 6 runs failed`, every run `Tests  136 passed (136)`, `exit=0`. Run it 2–3
   times; each passes. On main (before this change) the same script failed 1 of 12 runs, on
   "aborts the replaced Search's request". (evidence: `05-after-concurrent.log`,
   `01-baseline-concurrent.log`)
2. `cd apps/web && DEBUG=vitest:browser:playwright pnpm exec vitest run 2>&1 | grep -c "creating the browser page for"; cd ../..`
   **Expect:** `4` (12 on main, on a 16-core machine). The same in `packages/widgets`,
   `packages/features`, `packages/components`, and in `packages/adapters` with `--project browser`.
   (evidence: `02-pages-per-run.log`, `02b-pages-per-run-after-refactor.log`)
3. `bash .verification/fix-browser-tests-under-load/red-tests.sh; echo "exit=$?"`
   **Expect:** both abort tests fail with `expected [ false, false ] to strictly equal [ true, false ]`,
   then `restore: cmp identical`, `exit=0`. (evidence: `03-red-tests.log`)
4. `pnpm code-check; echo "exit=$?"`
   **Expect:** `exit=0`, no warnings; tests lib 6, components 50, use-cases 455, adapters 315,
   widgets 131, features 114, web 136. In the output each package's tests are one whole block,
   `> @nanite/<package>@0.0.0 test …` through its `Test Files` line, before the next package's
   block starts. On main they run 4 at a time, as interleaved lines prefixed `<package> test:`. (evidence: `04-code-check.log`)
5. `pnpm test:slow; echo "exit=$?"`
   **Expect:** `exit=0`; api 210, assistant 154, adapters contract 68. (evidence: `06-test-slow.log`)

## Not covered

- The "Failed to fetch dynamically imported module" failure: it never happened in this session,
  before or after, so this change is not shown to fix it.
- Many full `pnpm test` runs at once across worktrees: tested only as 6 concurrent web-app runs.
- CI timing: CI's runners may have fewer than 4 cores, where `maxWorkers: 4` opens more pages than
  the old default (cores − 1). Not measured.
