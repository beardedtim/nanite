# Review 1: a2-depcruise-config

VERDICT: CHANGES REQUESTED

## Findings

### should-fix

- **`MANUAL_TEST_STEPS.md:30`: you can't undo step 4 as written.** The step says to undo the probe
  rule with `git checkout .dependency-cruiser.mjs`. The orchestrator runs the manual steps in the
  worktree before it commits (SKILL.md step 4.4 comes before 4.5). At that point the file is
  untracked (`git status --porcelain` shows `?? .dependency-cruiser.mjs`), so the command fails.
  I ran it: `error: pathspec '.dependency-cruiser.mjs' did not match any file(s) known to git`,
  exit 1.
  Failure scenario: the orchestrator runs step 4, the revert fails, and the probe rule stays in
  the config. Steps 5 and 6 then run against the wrong file. If nobody notices, the probe rule
  gets committed, and `check:deps` fails with 218 errors on the feature branch.
  Fix: copy the file aside before the edit and restore it afterwards, for example
  `cp .dependency-cruiser.mjs /tmp/depcruise.bak` and then `cp /tmp/depcruise.bak .dependency-cruiser.mjs && cmp /tmp/depcruise.bak .dependency-cruiser.mjs`.
  Another fix is to write the probe rule to a separate file and run
  `npx depcruise apps packages services --config <that file>`. That way the step never edits
  the real config.

### nit

- None.

## Checked and sound

- **Scope matches the DAG row and Plan Step A2.** There is a new `.dependency-cruiser.mjs` with
  `forbidden: []` and exactly the four options from the plan, using the same values.
  `check:deps` is `depcruise apps packages services`, and `code-check` runs it after
  `check:lint`. The `biome.jsonc` override entry is allowed by A2 step 4: the override turns
  off `noDefaultExport` and the Node rules, which this file needs. Nothing from A3 (the rules)
  or A4 (the Biome removal) has leaked in. The two recorded deviations (the Biome override, and
  a comment on each option) are fine. Neither blocks a3, which only fills in `forbidden`.
- **Check command.** I ran `timeout 300 pnpm code-check` in the worktree: exit 0, with no
  diagnostics. `check:deps` printed
  `✔ no dependency violations found (198 modules, 475 dependencies cruised)`. That module
  count matches the plan's 198, so TypeScript was parsed, as the a1 hand-off note asks us to
  confirm. The test counts match the baseline.
- **`npx depcruise --info`** shows ✔ `typescript@6.0.3`, ✔ `.ts` and ✔ `.tsx`.
- **I reproduced all three entries in `red-tests.md`.** Each used a variant config in the
  scratchpad, passed with `--config`, so the worktree was never edited:
  - probe rule: `x 218 dependency violations`, exit 218;
  - without `tsPreCompilationDeps`: `modules=197 deps=326 typeOnly=0`;
  - without `enhancedResolveOptions`: `unresolved=17`.

  With the config as written, I got `modules=198 deps=475 typeOnly=149 unresolved=0`. All of
  these match the logs.
- **`exclude` pattern.** The summary lists this as unverified, so I probed it. In a scratch
  tree, `packages/x/src/i.js` imports both `../dist/a.js` and `../.verification/b.js`. With the
  node's config, only `packages/x/src/i.js` was cruised, so both folders are excluded.
- **Manual steps 1, 2, 3, 5 and 6** match the real output: the module and dependency counts,
  the script line, and the `count-deps.mjs` output.
- **Evidence.** Every claim in `SUMMARY.md` is backed by its log. There are no screenshots,
  and this node has nothing visual.
- **Hand-off.** There is no `HANDOFF.md`, and none is needed. The 17 unresolvables and the
  module-count check are already in the plan's hand-off notes and "Current state".
- I made no changes to the worktree, apart from writing this file. I deleted my scratch copy.
