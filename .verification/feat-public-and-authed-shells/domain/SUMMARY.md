# Summary: node `domain`

## Files changed

- `packages/use-cases/index.ts`: exports every public Manifest name (types with `export type`).
- New `packages/use-cases/manifest/`:
  - `manifest.ts`: `SectionId`, `Manifest`.
  - `ports.ts`: `ManifestError` (unauthorized / unavailable / unreadable, each with `detail`),
    `ManifestApi`, `ManifestPorts`.
  - `events.ts`: `ManifestEvent`.
  - `reportingManifestFailures.ts`: the safety net and `manifestFailedMessage`.
  - `loadManifest.ts`: `loadManifest`, `LoadManifestInput`, `manifestSessionEndedMessage`.
  - `manifestReducer.ts`: `ManifestStatus`, `ManifestState`, `initialManifestState`,
    `manifestReducer`.
  - `testPorts.ts` (not exported): `aManifest`, `fakeManifestApi`, `throwingManifestApi`,
    `rejectingManifestApi`.
  - `loadManifest.test.ts`, `manifestReducer.test.ts`.

## Claims and evidence

| Claim                                                                            | Evidence                                    |
| -------------------------------------------------------------------------------- | ------------------------------------------- |
| A5 passes: use-cases tests 245 → 268, all passing                                | `00-baseline.log`, `criterion-A5.log`       |
| Each event, each error kind's message, throw and rejection safety net are tested | `manifest-tests-verbose.log`, `criteria.md` |
| Every new behaviour's tests go red when the behaviour is broken                  | `red-tests.md`, `red-tests.log`             |
| Stable across 3 runs                                                             | `repeat-runs.log`                           |
| `pnpm fmt` then `pnpm code-check` exit 0 with no warnings                        | `check.log`                                 |

## Deviations from the plan

- `manifestFailedMessage` lives in `reportingManifestFailures.ts` (as `unexpectedNotesFailure` lives
  in `notes/reportingFailures.ts` and `unexpectedSessionFailure` in
  `identity/reportingSessionFailures.ts`), since the safety net uses it too; `loadManifest.ts`
  imports it. Both constants are exported from `packages/use-cases/index.ts`, so callers see no
  difference.
- The dispatch called the use-cases suite "vitest browser mode"; this package's
  `vitest.config.ts` runs in Node. Nothing was changed about that.

## Flaky browser-test imports (not from this change)

Three of four `pnpm code-check` runs failed in browser-mode suites this node does not touch
(`packages/widgets`, then `apps/web`) with `TypeError: Failed to fetch dynamically imported module:
http://localhost:23315/...` and no assertion failures (`check-flaky-widgets-run.log`,
`check-flaky-app-run.log`; a third such run was overwritten). They happened while other worktrees'
vitest runs were active on the same machine (load average 5–6.5). `pnpm --filter @nanite/widgets test`
passed 6/6 on the clean base commit (changes stashed) and 6/6 with the changes, in back-to-back runs.
The final `pnpm code-check` passed (`check.log`, exit=0). The cause was not pinned down further.

## Unverified

- The cause of the intermittent browser-test import failures above (reasoning: contention with
  parallel worktrees; not proven).
