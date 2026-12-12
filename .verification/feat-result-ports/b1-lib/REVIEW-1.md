# Review 1: b1-lib

VERDICT: APPROVE

## Findings

No blockers and nothing to fix before merge. Three nits:

1. **nit**: `.verification/feat-result-ports/b1-lib/step2-grep.log:1-11` is out of date. Its first
   header line reads `"<Result|, Result>|Result extends"`, so the `\b` was lost, and the plan's
   grep has `<Result\b`. The `SUMMARY.md:45-46` lines it quotes (`result.test.ts:18,42`) no longer
   match `SUMMARY.md`, which now says `18,37,64,67`. A reader who compares the log with the summary
   will find two versions of the same deviation. Running step 9 today also matches the log's own
   lines. The conclusion has not changed: the declarations-only grep still exits 1, and I re-ran it.
   Fix: regenerate the log last.
2. **nit**: `SUMMARY.md` (Claims table, row 2) says the lib test went red before `index.ts` and
   `result.ts` existed, but no evidence file backs that claim ("not saved to a file"), while
   "Unverified" says "None". Either list the claim under Unverified or drop it. `red-tests.md`
   already shows that each test can fail.
3. **nit**: `MANUAL_TEST_STEPS.md` step 4 is three actions ("For each of …"), and the command it
   gives is only the `@nanite/use-cases` one. Someone with no context has to work out the other two
   commands themselves. Split it into 4a/4b/4c with the full command for each.

## Deviations judged

- **Step 2 grep (SUMMARY deviation 1)**: sound. The plan's regex `<Result\b|, Result>|Result
  extends` also matches uses of the type, such as `Promise<Result<…>>` (`.docs/ARCHITECTURE.md:270`
  was already there before this node), so it can never "find nothing" once `Result` is used. The
  replacement regex matches only type-parameter declarations. I ran it on the worktree and it found
  no lines (exit 1). `HANDOFF.md` passes the better grep on to b3–b6, which keeps later checks
  meaningful. The DAG row's "Observable result" for b1 uses the old grep, so the orchestrator should
  accept this node with the new one.
- **Test seam (deviation 2)**: the tests import from `../index`, the public entry, so they also
  cover what the package exports. This is better than the plan.
- **Narrowing test shape (deviation 3)**: the tests compile only if narrowing works, and the
  `Extract<…>` assertions run unconditionally. Both went red under a narrowing bug, and I reproduced
  that.
- **G3/G4**: Step 1.6 is correctly absent. `HANDOFF.md` tells a4 that lib imports nothing today.
  Steps 1 and 2 are both here and still uncommitted, as the brief expects; the plan's two commit
  messages are for the orchestrator.
- **`test:slow` not run (deviation 4)**: acceptable. The only adapter change is a rename of a type
  parameter.

## Checked and sound

- **Scope versus the DAG row**:
  - Every file in the row changed: `packages/lib/**`; the three `package.json`s (in
    `dependencies`); `pnpm-lock.yaml` (only link entries plus the lib importer);
    `.docs/ARCH_DIAGRAMS.md` (the sentence removed); and all eight Step 2 files.
  - Nothing outside the row changed: no source imports `@nanite/lib` yet, and no ports were touched.
- **Spec**:
  - `result.ts` matches the plan's code exactly, and it matches ARCHITECTURE.md's "lib" section and
    ADR 0004: the readonly union, `ok()`/`ok(value)`/`err(error)`, no `unwrap`, and no imports.
  - `index.ts` exports only `err`, `ok` and `type Result`.
  - `package.json` has no `dependencies`, and its devDependencies are all `catalog:`.
  - The three config files are byte-identical to `packages/use-cases`'s (I diffed them).
- **Type probe** in a scratch copy, which compiled cleanly under both tsconfigs:
  - `async (): Promise<Result<void, E>> => ok()`;
  - a ternary of `ok([1])`/`err(...)` against `Promise<Result<readonly number[], E>>`;
  - early-return `if (!r.ok) return r;` inside a generic function, re-typed to `Result<string, E>`;
  - `ok(undefined)` as `Result<number | undefined, E>` (the "not found" case in ADR 0004).

  Later nodes will use each of these patterns.
- **Step 2 renames**: they are purely mechanical, `Result` → `Returned` with no other edits. The
  declarations-only grep finds nothing.
- **Red tests**: I reproduced three of them in a scratch copy, and each one failed as recorded:
  - `err` holds its error: Vitest reported 3 failed.
  - narrowing (`ok: boolean`): TS2339 at 56,35 and TS2344 at 65,23.
  - unreadable before narrowing: TS2578 at 81,5.

  The file was restored and `cmp` showed it identical.
- **Manual steps**:
  - Step 4 with `@nanite/adapters` printed the three expected lines and exited 0.
  - Step 5 (`@nanite/service-api`) exited 1 with `Cannot find module '@nanite/lib'`.
  - Step 7 printed `0`.
  - Step 8 found no lines and exited 1.
  - Step 9's matches are as listed: `ARCHITECTURE.md:270`, `result.test.ts` lines 18, 37, 64 and 67,
    and files under `.verification/`.
- **Hand-off**: it covers what b3–b6 need (the import line, `ok()` typing, the renamed parameters,
  the better grep) and what a4 needs (lib has no imports).
- **`timeout 300 pnpm code-check`**: I ran it unpiped in the worktree and it exited 0 with no
  diagnostics. lib's `check:types` ran under both tsconfigs, and the lib tests passed, 6 of 6.
  Every other package ran its tests too, and code-check passed.
