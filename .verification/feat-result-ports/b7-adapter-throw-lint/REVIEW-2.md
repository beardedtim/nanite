# REVIEW-2: b7-adapter-throw-lint

VERDICT: APPROVE

## Round-1 findings

1. **`*.test.tsx` not excluded: resolved.** `biome.jsonc` now has `"!**/*.test.tsx"`, which matches the `include` in the adapters' vitest config. I reproduced it in a scratch copy, since deleted: a top-level `throw` in a new `packages/adapters/system/probe.test.tsx` gives no plugin diagnostic. `red-exclusions.log` shows the throw is flagged at `probe.test.tsx:3:3` when the exclusion is removed, so the exclusion is what silences it.
2. **`oidc/testManager.ts` linted as adapter source: resolved.** It is now excluded by its exact path, `"!packages/adapters/oidc/testManager.ts"`, so its siblings in `oidc/` stay linted. I reproduced both sides in a scratch copy: a `throw` appended to `testManager.ts` gives no plugin diagnostic, and a `throw` appended to `oidc/toSignedInUser.ts` gives `toSignedInUser.ts:39:3 plugin`. Probe 12 shows the same for `oidcIdentity.ts`, and `red-exclusions.log` shows `testManager.ts:109:3` flagged without the exclusion. Probe 11 exits 1, but only because of `useExportsLast` (info) on the code the probe appended; `MANUAL_TEST_STEPS.md` says so.
3. **Blind spots not handed to b8: resolved.** The new `HANDOFF.md` has a b8 section listing everything the lint can't see:
   - `Promise.reject` and a `new Promise` whose executor calls `reject`;
   - `throwIfAborted`;
   - a callee that throws when its call isn't wrapped (`JSON.parse`, `structuredClone`, `Storage`, `fetch`, `oidc-client-ts`);
   - the `biome-ignore-all` and plugin-wide `biome-ignore lint/plugin` comments, which silence it.

   It tells b8 that the ARCHITECTURE.md Enforcement bullet (around lines 489–491) must not claim more than the plugin does. "Not covered" in `MANUAL_TEST_STEPS.md` lists the same gaps, and probes 13–15 back three of them.
4. **Suppression escape hatches (Biome behaviour): no change needed.** As agreed, nothing changes in this node. The behaviour is now recorded in HANDOFF.md and backed by probes 14–15.

## New findings

None.

## Checked

- **Diff.** Besides the two new globs, the diff is unchanged from round 1. `SUMMARY.md` and `red-tests.md` add claims for the new exclusions, each backed by `prove-plugin.log` probes 10–12 or `red-exclusions.log`.
- **`prove-plugin.log` probes 10–15.** Each prints `restored: byte-identical`, or `restored: removed` for the new file.
- **`timeout 300 pnpm code-check`** exits 0.
  - Lint: `Checked 257 files … No fixes applied.`, with no diagnostics.
  - Tests: lib 6, components 34, use-cases 245, adapters 144, widgets 41, features 71, web 46. All pass.
- **Worktree.** `git status` afterwards shows only the node's intended changes.
