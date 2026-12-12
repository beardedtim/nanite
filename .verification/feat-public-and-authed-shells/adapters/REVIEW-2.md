# Review 2: adapters

VERDICT: APPROVE

## Round 1 finding

1. **should-fix, Section list not checked for completeness: RESOLVED.**
   - **The fix.** `packages/adapters/shared/sectionIds.ts` now holds one list, `everySectionId`,
     which is checked against `SectionId` in both directions:
     - `satisfies` refuses an ID that is not a `SectionId`.
     - The conditional type of `everySectionId` fails to compile when a `SectionId` is missing from
       the list.
   - **Where it is used.** `http/httpManifestApi.ts` builds `z.enum(everySectionId)` from it, and
     `memory/inMemoryManifestApi.ts` uses it in `manifestFor`, so the two adapters cannot drift
     apart.
   - **What I ran.** I worked in a `mktemp -d` copy of the worktree, which I deleted afterwards.
     - `section-list-probe.sh` exited 0. Its output includes
       `shared/sectionIds.ts(15,14): error TS2322: Type 'readonly ["notes", "assistant"]' is not assignable to type '"calendar"'`
       and `check:types exit=1`, and `cmp` confirmed `manifest.ts` was restored.
     - I added `"calendar"` to `SectionId` by hand and got the same errors.
     - For the reverse direction, I cut `SectionId` down to `"notes"`. That gives
       `shared/sectionIds.ts(7,26): error TS2322: Type '"assistant"' is not assignable to type '"notes"'`.
     - `cmp` confirmed the file was restored.

## Criteria

These are unchanged from round 1 and re-confirmed by the runs below:

- A2: PASS
- A3: PASS
- A4: PASS (the round 1 probe; this round touched neither the routes nor the path)
- A6: PASS
- A22: PASS
- A23: PASS

## Regression checks (in the worktree, under `timeout`, unpiped)

| Check | Exit | Result |
| ----- | ---- | ------ |
| `pnpm --filter @nanite/adapters test` | 0 | 164 tests in 14 files passed |
| `pnpm test:slow` | 0 | api: 50 tests in 5 files; adapters: 37 tests in 3 files |
| `pnpm --filter @nanite/adapters check:types` | 0 | no errors |
| `pnpm check:lint` | 0 | "Checked 288 files … No fixes applied.", no warnings or infos |
| `pnpm check:fmt` | 0 | all files formatted |
| `depcruise packages/adapters` | 0 | `sectionIds.ts` imports only types from `@nanite/use-cases` |

As the coordinator asked, I did not run `pnpm code-check`.

## Findings

None: no blockers, no should-fix items and no nits.

## Evidence and hand-off

- **MANUAL_TEST_STEPS.md step 9.** I ran it in the scratch copy, and its **Expect** matches my
  output line for line. The script contains no absolute paths. It backs up the file it edits with
  `mktemp -d` and checks the restore with `cmp`.
- **SUMMARY.md.** It records the change as deviation 8 and backs the claim with
  `section-list-probe.log`.
- **HANDOFF.md.** It tells web-shells that a new `SectionId` must be added to `everySectionId`, and
  that the in-memory fake then offers it by default. It tells docs the order for adding a Section:
  first `SectionId`, then `everySectionId`, then the API's `manifestFor`.
- **Worktree state.** `git status` shows only the expected change, the new untracked
  `shared/sectionIds.ts`. No process I started is still running.
