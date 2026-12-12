# Review 2: a3-depcruise-rules

VERDICT: APPROVE

## Earlier findings

1. **should-fix, `thirdParty()` missed `@types/` forms: resolved.**
   - The fix, at `.dependency-cruiser.mjs:19-20`: the prefix is now
     `(^|^@types/|/node_modules/|/node_modules/@types/|/node_modules/\.pnpm/[^/]+/node_modules/)`.
     dependency-cruiser accepts it, since `code-check` runs it.
   - I reran `prove-all.sh ui-libraries-not-in-ui-free-layers` and `prove-all.sh service-no-ui`.
     - The new `--link` probes symlink `@types/react` into `packages/use-cases/node_modules` and
       `services/api/node_modules`.
     - Each now fails by name: `ui-libraries-not-in-ui-free-layers` and `service-no-ui`. There is no
       `not-to-unresolvable`, which confirms the import resolved through `@types`.
     - Each run ends with `tree restored: … probe files and link gone`.
     - The existing `services/api/node_modules/@types/node` was left intact.
     - 5/5 and 5/5 PASS.
   - `types-red.log` shows the red run. With the old `thirdParty()`, the use-cases link probe
     reports `rules seen: (none)`, `FAIL`, and the config is restored byte-identical afterwards.
   - `third-party-negatives.log` shows:
     - the resolved `@types/react`, bare `@types/react` and `@types/react-dom` paths now match;
     - `thirdParty("react")` still does not match `@types/react-dom`, `react-dom` or
       `react-markdown`.
   - `prove-all.log`: `probes passed=69 failed=0`.
2. **nit, `lint/plugin` wording in HANDOFF: resolved.** `HANDOFF.md:11-14` now says `probe.sh`
   lists only three-part rule names, so a plugin diagnostic never shows, before or after a4.
   MANUAL_TEST_STEPS step 7 no longer has the aside.
3. **nit, the `oidc-only-in-adapters` comment: left as is on purpose.** That's acceptable: it's
   wording carried over from Biome, deviation 5 is documented, and HANDOFF tells a5 to describe the
   scope accurately.

## New findings

None.

## Check command

`timeout 300 pnpm code-check`: **exit 0**, no diagnostics.

- `✔ no dependency violations found (224 modules, 701 dependencies cruised)`.
- Tests: use-cases 235, components 34, adapters 128, widgets 41, features 71, web 46.

`git status` after all probes: only `.dependency-cruiser.mjs` modified, plus the evidence folder.
