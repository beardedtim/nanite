# Hand-off notes from a3-depcruise-rules

## For a4-drop-biome-imports

- Reuse the probes: `bash .verification/feat-result-ports/a3-depcruise-rules/prove-all.sh <rule>`
  runs one rule's probes; with no argument, all 69. It creates temporary files only and checks
  `git status` afterwards. Copy it (and `probe.sh`) into a4's folder if a4 needs its own evidence.
- The lib proof on the real package (Step 1.6, G3): with `packages/lib` present, add
  `import "@nanite/use-cases";` to `packages/lib/index.ts`. Expect `lib-not-to-other-packages`
  (and `not-to-unresolvable`, since lib doesn't list use-cases). The existing lib probes in
  `prove-all.sh` write `packages/lib/probe.ts`, which also works once the folder exists.
- The `--inline-type` probe looks for `lint/style/useImportType` in `biome lint` output. It
  should still pass after the GritQL plugin goes. `probe.sh` lists only three-part rule names
  (`lint/<group>/<rule>`), so a plugin diagnostic never shows in "biome rules seen", before or
  after a4.
- `probe.sh --link LINK TARGET` adds a temporary symlink (removed afterwards). The two `@types/react`
  probes use it to give use-cases and services/api a resolvable `@types/react`.
- Rule names, for the commit message and docs: see `SUMMARY.md`.

## For a5-docs-depcruise

- `pnpm check:deps` now reads `224 modules, 701 dependencies cruised`, not 198/475: third-party
  packages are leaf modules in the graph (see SUMMARY.md, Deviations).
- Two scope points to describe accurately: `oidc-client-ts` is limited to adapters within `apps`
  and `packages` only (services may use any non-UI catalog entry, as in Biome today), and an
  unresolvable `import type` of `@nanite/use-cases/…` is reported by `use-cases-type-only` as
  well as `no-deep-imports`/`not-to-unresolvable`, because dependency-cruiser types an unresolved
  import only as `unknown`.

## For anyone adding a rule

- dependency-cruiser rejects a regex with nested repetition (`(…[^/]+…)?`) as unsafe and exits 1
  before cruising. Use an alternation instead, as `thirdParty()` does.
- Biome's `noSecrets` flags long regex strings. Pass layer names to `workspace(...)` as separate
  arguments; a literal that still trips it gets a `biome-ignore lint/security/noSecrets` with a
  reason.
