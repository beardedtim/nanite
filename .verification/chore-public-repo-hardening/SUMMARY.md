# Summary (light path, built by the orchestrator)

## Files changed

- `.github/workflows/ci.yml`: every action SHA-pinned with a version comment; `persist-credentials:
  false` on all 8 checkouts; local setup action as `$/.github/actions/setup`; new `actions` and
  `zizmor` jobs; `gate.needs` gains both; header sentence on zizmor.
- `.github/actions/setup/action.yml`: `pnpm/action-setup` and `actions/setup-node` SHA-pinned.
- `.github/scripts/check-action-pins.mjs`: new pin check (Node built-ins only).
- `package.json`: `check:actions`, and `code-check` runs it after `check:types`.
- `biome.jsonc`: Node override includes `.github/scripts/**/*.mjs`.
- `.github/dependabot.yml`: new.
- `pnpm-workspace.yaml`: `minimumReleaseAge: 10080` with its comment.
- `SECURITY.md`: new.
- `.github/CODEOWNERS`: `package.json` at any depth, `/pnpm-lock.yaml`, `/SECURITY.md`.
- `.docs/CODING_WORKFLOW.md`: the zizmor exception.

## Claims and evidence

| Claim | Evidence |
| ----- | -------- |
| A1–A12 pass | `criteria.log` (from `criteria.sh`), `criteria.md` |
| The pin check notices three deliberate bugs | `red-tests.log` (from `red-tests.sh`), `red-tests.md` |
| zizmor went from 21 findings to none, with no suppressions | `zizmor-baseline-main.log`, `criteria.log` A8 |
| `code-check` exit 0, 587 tests (baseline 587); `test:slow` exit 0, 70 (baseline 70) | `check.log`, `test-slow.log`, `00-baseline.log`, `00-baseline-slow.log` |

## Deviations

- Local setup action uses `$/` (self-repository syntax) instead of `./`, at the owner's answer to
  zizmor's unforeseen `self-repository` finding. The pin check accepts both prefixes as local.

## Unverified

- Everything that needs GitHub: the new CI jobs, zizmor's online audits, GitHub accepting the `$/`
  syntax and the nested `github/codeql-action` reference, Dependabot config validation (A13).
