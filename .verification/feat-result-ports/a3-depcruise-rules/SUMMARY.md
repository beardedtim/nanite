# Summary: a3-depcruise-rules

Saved by the orchestrator from the implementer's report (the implementer's harness refused to
write this file).

## Files changed

- `.dependency-cruiser.mjs`: `workspace()` and `thirdParty()` helpers, 26 rules (all `error`) in
  ARCHITECTURE.md's order, and a changed `exclude` (deviation 1).
- No tests changed; counts unchanged (use-cases 235, components 34, adapters 128, widgets 41,
  features 71, web 46).

## Rules, each proved by name (`prove-all.log`: 69 probes, passed=69 failed=0)

- Matrix: `lib-not-to-other-packages`, `components-not-to-use-cases`,
  `components-not-to-higher-layers`, `use-cases-not-to-other-layers`, `use-cases-type-only`,
  `adapters-not-to-ui-layers`, `widgets-not-to-higher-layers`, `widget-not-to-other-widget`,
  `features-not-to-adapters`, `feature-not-to-other-feature`, `not-to-apps`,
  `app-not-to-other-app`, `not-to-services`, `service-standalone`.
- Deep imports: `no-deep-imports`.
- Third-party: `ui-libraries-not-in-ui-free-layers`, `service-no-ui`, `router-only-in-apps`,
  `tiptap-only-in-components`, `markdown-only-in-components`, `oidc-only-in-adapters`,
  `hono-only-in-services`, `postgres-only-in-services`, `testcontainers-only-in-slow-tests`.
- E2: `no-circular`, `not-to-unresolvable`.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| `check:deps` passes on today's code (224 modules, 701 dependencies) | `code-check.log` |
| Every rule fails by name on a probe; allowed imports pass | `prove-all.log`, `red-tests.md`, `third-party-negatives.log` |
| Type-only rule catches value import, value re-export, `export *`, side-effect, dynamic, template dynamic | `prove-all.log` |
| Inline `import { type X }` passes depcruise, caught by Biome `useImportType` | `prove-all.log` |
| Helpers match resolved and bare forms | `check-helpers.log` |
| `thirdParty()` matches a type import resolved through `@types/<name>` (review 1); `thirdParty("react")` doesn't match `@types/react-dom` | `prove-all.log` (the two `--link` probes), `types-red.log` (red without the fix, then restored, `cmp` byte-identical), `third-party-negatives.log` |
| a2's `exclude` hid every import resolving into `node_modules` | `old-exclude-probe.log`, `a2-exclude-hides-third-party.log` |
| Final code-check exit 0, no diagnostics | `code-check.log` |

## Deviations

1. `exclude` changed to `^(apps|packages|services)/[^/]+/(node_modules|dist)/|(^|/)\.verification/`.
   a2's value dropped every import resolving into `node_modules` (and `dist` matched
   `…/hono/dist/…`), so e.g. `import "postgres"` in non-contract adapter code passed. Module count
   rises to 224 = 190 own + 8 Node built-ins + 26 third-party leaves.
2. `thirdParty()` uses an alternation,
   `(^|^@types/|/node_modules/|/node_modules/@types/|/node_modules/\.pnpm/[^/]+/node_modules/)`:
   dependency-cruiser rejects the plan's nested optional group as an unsafe regex. The `@types/`
   forms (added after review 1) catch a type import that resolves to `@types/<name>` when a
   package lists only the types (for example `import type { ReactNode } from "react"` in use-cases
   with `@types/react` listed).
3. Biome `noSecrets` flagged long regex strings: `workspace()` takes several names, the deep-import
   `pathNot` is an array, and one literal carries a `biome-ignore lint/security/noSecrets` comment.
4. Rule comments: verbatim from Biome/GritQL where one message existed; merged where Biome had
   several per layer; new wording from ARCHITECTURE.md where Biome had none.
5. Scope kept as Biome has it: `oidc-only-in-adapters` covers `apps` and `packages`; services' UI,
   router, TipTap and Markdown fall under `service-no-ui`; the Testcontainers exemption covers
   `services/*/test/**` and `services/*/vitest.config.ts`.
6. An unresolvable `import type` of `@nanite/use-cases/…` also fires `use-cases-type-only`
   (unresolved imports are typed only `unknown`); it is forbidden anyway.

## Unverified

- The lib rules against the real `packages/lib` (node a4).
- App-to-app and service-to-service rules proved only with temporary second packages.
- A bare-name deep import inside the same package (`@nanite/use-cases/x` from
  `packages/use-cases`): reasoning from the regex only.

## Review 1 changes

- `thirdParty()` gains `^@types/` and `/node_modules/@types/` in its prefix alternation (still no
  nested repetition; the safe-regex check accepts it).
- `probe.sh` takes `--link LINK TARGET` for a temporary symlink. `prove-all.sh` adds two probes:
  use-cases and `services/api` each get a temporary `node_modules/@types/react` symlink, plus a
  `import type { ReactNode } from "react"` probe. They fire `ui-libraries-not-in-ui-free-layers` and
  `service-no-ui`. Both probes removed the link, and `node_modules` was unchanged afterwards.
- `third-party-negatives.mjs` (new) produces `third-party-negatives.log`, adding the `@types/react`
  matches and the `@types/react-dom` non-match.
- HANDOFF.md and MANUAL_TEST_STEPS step 7 no longer suggest the `--inline-type` probe shows
  `lint/plugin`. MANUAL_TEST_STEPS gains step 7a, for the `@types/react` probe.
- The `oidc-only-in-adapters` comment is unchanged, as asked (a5).
