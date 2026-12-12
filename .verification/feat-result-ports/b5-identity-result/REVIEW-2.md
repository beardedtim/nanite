# Review 2: b5-identity-result

VERDICT: APPROVE

All four nits from round 1 are resolved, and round 2 raises no new findings.

## Earlier findings

1. **nit, neverThrows can't show the `err` is handled without a throw: resolved.**
   - The test is renamed "ends with its failure events when every port returns an error"
     (`packages/use-cases/identity/neverThrows.test.ts:104`). A comment above it says that under D4
     an `err` and a throw end in the same events.
   - `SUMMARY.md:56-60` no longer claims "without a throw", and Unverified (lines 74-76) lists the
     limit.
2. **nit, callback errors mapped by message: resolved.** HANDOFF has a new section, "For whoever
   words messages per `kind` (after D4)". It covers:
   - the four messages, and which two the real-library tests pin;
   - the unlisted errors that fall to `unavailable` (nonce, authority and client_id mismatch,
     `invalid request_type in state`, UserInfo `sub` mismatch);
   - re-checking the messages on an oidc-client-ts upgrade.
3. **nit, endSession hid the removal's failure: resolved.**
   - `packages/adapters/oidc/oidcIdentity.ts` now returns `removed.ok ? signedOut : removed`. A
     failed removal wins; otherwise the sign-out's own result is returned, `ok` or `err`.
   - The new test in `oidcIdentityErrors.test.ts:160-173` tells the two errors apart by `detail`
     (`SecurityError: blocked`, not `TypeError: Failed to fetch`).
   - I reproduced the new red entry in a scratch copy (since deleted). Restoring the old expression
     fails exactly that test: 1 failed, 14 passed. This matches `red-tests.md:303`.
4. **nit, local `refused`: resolved.** The variable is now `rejected`, and the adapter's doc
   comments say "turned it down". Two prose uses remain: `packages/use-cases/identity/ports.ts:10`
   ("refused its code or state") and the test label "the provider refused the code". Both follow
   the plan's own D1 wording and aren't the glossary term in use. I'm not raising them.

## Checked

- **Check command:** `timeout 300 pnpm code-check` (unpiped, in the worktree) exited **0**. Biome
  printed no diagnostics, and dependency-cruiser printed "no dependency violations found (204
  modules, 492 dependencies cruised)". Tests: use-cases 237, adapters 141 (one more than round 1,
  the new test), app-web 46.
- **Scope:** the file set is unchanged from round 1, so everything still sits inside the node's
  globs. Everything round 1 found sound is untouched by the round-2 edits.
