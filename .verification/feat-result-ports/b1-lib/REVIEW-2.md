# Review 2: b1-lib

VERDICT: APPROVE

## Earlier findings

1. **nit, stale `step2-grep.log`: resolved.** The log was regenerated last.
   - It excludes `:!.verification`, so it no longer matches its own lines or the lines
     `SUMMARY.md` quotes.
   - Its plan-grep header keeps the `\b`.
   - Its listed matches (`ARCHITECTURE.md:270`, `result.test.ts` lines 18, 37, 64 and 67) match
     the tree.
   - I re-ran the declarations-only grep and it exits 1.
2. **nit, unbacked "red first" claim: resolved.** The claim is out of the Claims table and now sits
   under "Unverified". There it says honestly that the order the files were written in is not
   shown.
3. **nit, step 4 had three actions: resolved.** Steps 4a, 4b and 4c are now separate, and each has
   the full command.

## New manual steps 4a–4c and 5

All are sound. I ran each one as written from the worktree root:

- **4a, 4b, 4c** (`use-cases`, `adapters`, `apps/web`) each print
  `file:///…/b1-lib/packages/lib/index.ts`, then `exit=0`, as expected.
- **Step 5** (`services/api`) prints `Cannot find package '@nanite/lib'`. It prints the same line
  with `NODE_PATH=$PWD/../../node_modules/.pnpm/node_modules` set. So the new steps no longer depend
  on pnpm's hoisted folder, which `resolve-lib.log` shows holds `lib`.
- **My checks that the control really tests something:**
  - From `services/api`, the same command resolves `hono`, a package it does depend on, to
    `node_modules/.pnpm/hono@5.0.0/…`. So the failure in step 5 comes from the missing dependency,
    not from the command.
  - From `packages/components`, which also lacks the dependency, the command also fails.
  - `packages/use-cases/node_modules/@nanite/lib` is a symlink to `../../../lib`, so 4a–4c succeed
    through the dependency each package declares.
- **Agreed: the new mechanism is better.** `import.meta.resolve` uses ESM resolution, which ignores
  `NODE_PATH`. In my round-1 run, the old step 5 happened to fail with `Cannot find module`, but
  the steps relied on shim behaviour, so the change is right.
- **No stale references to the old method.** `resolve-lib.ts` is deleted. The only remaining
  mentions of `pnpm exec`/`tsx --eval` are SUMMARY deviation text explaining why it was dropped,
  and step 4's warning against using it.
- `resolve-lib.log` matches what I saw.

## New findings

None.

## Re-checked

- **Code unchanged since round 1.**
  - `feat/result-ports` has moved on: it now has the a2 merge `95b6ffb`. So a plain
    `git diff feat/result-ports` shows a2's files as deletions (30 files). That is an artifact of
    the base moving, not this node's change.
  - Against the merge-base `15aa221`, the diff is the same as in round 1: 13 files, +52/−30.
  - `packages/lib/result/result.ts` has a newer modification time, but its content is identical to
    what I reviewed in round 1.
- **`timeout 300 pnpm code-check`** (unpiped) exited 0 with no diagnostics. Test counts: lib 6,
  use-cases 235, adapters 128, web 46, components 34, widgets 41, features 71.
- **Merging onto the current `feat/result-ports`** will bring in a2's `check:deps` with
  `forbidden: []`. Nothing in this node should trip it. The orchestrator's post-merge code-check
  covers it.
