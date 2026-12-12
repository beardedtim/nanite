# Review 1: node `domain`

VERDICT: APPROVE

## Criteria

- A5: PASS. I ran `timeout 600 pnpm --filter @nanite/use-cases test` in the worktree: exit 0,
  `Test Files 27 passed (27)`, `Tests 268 passed (268)` (the baseline was 245, so 23 are new). The
  tests cover each event (`manifestLoading`, `manifestLoaded`, `manifestFailed`) from each of the
  four statuses, each error kind's message (`unauthorized` gets the Session-ended message;
  `unavailable` and `unreadable` get the generic one), and a `ManifestApi` that throws and one that
  rejects. Both end in `manifestFailed` with `manifestFailedMessage`, return `undefined`, and
  nothing escapes `drain`.

## Findings

No blockers and no should-fix findings.

- nit: `SUMMARY.md` ("Deviations from the plan") records only where `manifestFailedMessage` lives.
  It leaves out the second recorded deviation: `manifestSessionEndedMessage` is declared after
  `messageFor` and `loading` (`packages/use-cases/manifest/loadManifest.ts:35-37`). Risk: a later
  reader moves the constant back up and the check fails. I checked the reason: in a scratch copy I
  moved the constant above `messageFor`, and `biome lint` reported the info "All exports should be
  declared after all non-export statements". `.biome/no-infos.mjs` fails `code-check` on any info.
  `messageFor` reads the constant only when called, so the declaration order causes no TDZ error at
  run time. The deviation is sound; only the record is missing.
- nit: `MANUAL_TEST_STEPS.md` step 5 (`pnpm code-check`, "Expect: exit code 0") gives no
  instruction for the known browser-suite flake. My first `code-check` exited 1: four `apps/web`
  suites failed with "Failed to fetch dynamically imported module", and no assertion failed. One
  rerun of `pnpm --filter @nanite/app-web test` failed all 8 suites the same way. A second rerun
  passed, 46/46. This node touches nothing under `apps/web`. Someone with no context who runs step 5
  could still reject the node. The step should say to rerun once on that error.
- nit: `SUMMARY.md` says the widgets comparison ran "on the clean base commit (changes stashed)".
  This repo's workflow forbids bare `git stash`, because the stash is shared across worktrees.
  `git stash list` is empty now, so nothing was left behind. Use a scratch copy next time.

## What I checked and found sound

- **Plan conformance.** `manifest.ts`, `ports.ts`, `events.ts`, `loadManifest.ts`,
  `manifestReducer.ts` and `reportingManifestFailures.ts` match "Design → 2" type for type,
  including the doc comments on `ManifestError` and `ManifestState`. The message strings match the
  plan exactly. `LoadManifestInput` has the `loadNotes` shape. Every public name is exported from
  `packages/use-cases/index.ts`, with types under `export type`. `testPorts.ts` is not exported.
- **Scope.** The only changes are `packages/use-cases/index.ts`, the new
  `packages/use-cases/manifest/` folder and the evidence folder. No adapters, app, API or docs are
  touched.
- **Deviation 1** (`manifestFailedMessage` in `reportingManifestFailures.ts`): this matches
  `unexpectedNotesFailure` and `unexpectedSessionFailure`. The constant is exported from the index,
  so the later `adapters` and `web-shells` nodes can import it unchanged.
- **Correctness.**
  - `messageFor` and the reducer are exhaustive (`satisfies never`), as in `notesReducer` and
    `sessionReducer`.
  - The safety net is a copy of `notes/reportingFailures.ts`. It catches both a synchronous throw in
    `load()` and a rejection, and it also catches a second throw.
  - `manifestLoading` clears `manifest` and `error` from every status.
- **Architecture and docs.**
  - The domain imports only `@nanite/lib` (`check:deps`: no violations).
  - Glossary terms are capitalised in code, tests and copy (Manifest, Section, Session, User).
  - The tests follow TESTING.md "Failures at a port": fakes fail with `err`, and a throwing and a
    rejecting fake prove the safety net.
- **Check.**
  - `pnpm check:fmt`: exit 0.
  - In `pnpm code-check`, lint, deps, types and actions passed with no warnings. lib (6), components
    (34), use-cases (268), adapters (144), widgets (41) and features (71) all passed.
  - `apps/web` hit the flake described above, then passed 46/46 on the second rerun.
- **Red tests.**
  - I ran `red-tests.sh` in a scratch copy of the worktree. All 10 mutations went red, each file was
    restored byte-identical, and the script exited 0.
  - My own extra mutation also went red: I removed the safety net's `manifestFailed` yield, and 4
    tests failed.
- **Manual steps.**
  - I ran steps 1 to 4 as written (step 3 in a scratch copy). Each matched its **Expect**, including
    `Tests 23 passed (23)` and the listed test names.
  - Step 5 is covered by the nit above.
- **Evidence.**
  - No absolute paths outside the repo in `red-tests.sh` or the `.md` files.
  - `check.log` shows exit 0 with all suites passing, and `repeat-runs.log` shows 3 runs of 268.
  - Every claim in `SUMMARY.md` has a log behind it.
- **Hand-off.** There is no `HANDOFF.md`. Later nodes need nothing beyond the exported names in
  `index.ts`, which match the plan, so none is needed.
