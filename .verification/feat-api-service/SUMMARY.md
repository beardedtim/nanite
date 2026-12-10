# Summary: the API service, starting with notes on Postgres (ParadeDB)

Plan: `.scratch/api-service/PLAN.md` (gitignored). Branch: `feat/api-service`. Run with `run-plan`.

## DAG as it ran (`DAG.md`)

| Wave | Node                  | Review rounds | Merged |
| ---- | --------------------- | ------------- | ------ |
| 1    | `services-layer`      | 2             | yes    |
| 1    | `uuidv7-ids`          | 2             | yes    |
| 2    | `notes-routes`        | 2             | yes    |
| 3    | `http-notes-contract` | 2             | yes    |

No edge was added during the run; no merge conflicted. Each node's folder holds its reviews, red
tests, logs, and the orchestrator's own verification (`ORCHESTRATOR.md`, `orchestrator/`).

## Against the baseline (`00-baseline.log`)

| Check                           | Baseline                                                                        | Now                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `pnpm code-check`               | exit 0; use-cases 133, components 34, adapters 65, widgets 39, features 60, web 33 | exit 0, also without Docker; adapters 67 (UUIDv7 tests), the rest unchanged |
| `pnpm test:slow`                | did not exist                                                                   | exit 0; `services/api` 23, `packages/adapters` contract 20                    |

## Whole-change manual test (`MANUAL_TEST_STEPS.md`), run by the orchestrator on the feature branch

| Steps | What                                                                               | Result | Recording                       |
| ----- | ---------------------------------------------------------------------------------- | ------ | ------------------------------- |
| 1–8   | The API by hand on 8787: put, list, 400s (bad ID, NUL), delete, 404s, Ctrl-C, restart | PASS   | `api-by-hand.cast`              |
| 9–10  | The HTTP adapter against the running API; compose down                             | PASS   | `api-by-hand.cast`              |
| 11–14 | `test:slow`; without Docker; the two contract route breaks                         | PASS   | `slow-tests.cast`               |
| 15–18 | `code-check` without Docker; the standalone lint rule; `apps/web` unchanged; docs  | PASS   | `code-check-and-layering.cast`  |

Scripts that drove the recordings are in `whole/`. Step 17 first ran without `--no-pager`, and git's
pager blocked the recording; the step now uses `git --no-pager` and was recorded again.

## Definition of done

1. `code-check` green without Docker — step 15. 2. `test:slow` green; Docker message without Docker —
steps 11, 12. 3. The suite through the adapter → in-process API → ParadeDB — step 11 and
`http-notes-contract/orchestrator/step1.log`. 4. Both route breaks named — steps 13, 14. 5. The
`noRestrictedImports` "a service is standalone" diagnostic — step 16. 6. Every new test red once — each
node's `red-tests.md`, plus one break of the orchestrator's own per node. 7. `apps/web` unchanged —
step 17. 8. Both `AGENTS.md` files — step 18. 9. This `MANUAL_TEST_STEPS.md`.

## Gaps

- `http-notes-contract/SUMMARY.md` is missing: the harness refused the implementer's write twice. Its
  content is in the run's session; the orchestrator did not write it on the implementer's behalf.
- Node globals type-check in the browser packages on this branch (not on `main`), since
  `services-layer` added `@types/node`. In the plan's follow-ups.
- No test would catch dropping `encodeURIComponent` from the adapter.
- Two one-off Chromium load failures in unrelated packages (`features`, `components`) during node
  runs; every rerun passed.
