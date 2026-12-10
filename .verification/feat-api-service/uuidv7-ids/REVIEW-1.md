VERDICT: CHANGES REQUESTED

# Review 1: `uuidv7-ids`

Reviewed the uncommitted diff against `feat/api-service` (`packages/adapters/system/ids.ts`,
`packages/adapters/system/ids.test.ts`) and every file in `.verification/feat-api-service/uuidv7-ids/`.
Probes ran in a scratch copy of the worktree, which has since been deleted.

## Findings

### should-fix

1. `.verification/feat-api-service/uuidv7-ids/MANUAL_TEST_STEPS.md:17`: the step 1 **Expect** says
   "the 13th character is `7`". In the printed IDs, which include dashes, the 13th character is the
   last digit of the second group. The version `7` is the 13th *hex digit*, which is the 15th
   character. Example from my run: `01a25e51-a2a6-7d17-...` has `6` as its 13th character. The
   orchestrator accepts the node by running these steps as written, so a literal check of this
   Expect fails on correct output. Fix: say "the first character of the third group is `7`" (or
   "the 15th character").

### nit

2. `packages/adapters/system/ids.ts:25`: "Needs a secure context (HTTPS or localhost) for `crypto`."
   This was true of `crypto.randomUUID`. `crypto.getRandomValues`, which the code now uses, is
   available in insecure contexts too, so the comment now states a limit that does not exist.
   Drop the sentence or change it to say that no secure context is needed.

No blockers.

## Check command

`timeout 600 pnpm code-check`, run unpiped in the worktree: **exit 0**. Prettier is clean, Biome
reports no warnings or infos, and all 6 projects type-check. Tests: use-cases 133, components 34,
adapters 67, widgets 39, features 60, apps/web 33, all passing. That matches the baseline (adapters
65 → 67) and `code-check.log`. No diagnostics. Every process I started has exited. The vitest
processes still running belong to the `services-layer` worktree.

## What I checked and found sound

- **Scope.** The diff touches only the two files the DAG row names. It adds no dependency and does
  not change the lockfile (plan deviation 4). Nothing from another node is included.
- **Plan conformance (decision 7, "`randomIds`", Step 3).**
  - IDs are lowercase UUIDv7, built from `crypto.getRandomValues` and `Date.now()` with no new
    dependency.
  - The tests check version and variant, and use `vi.useFakeTimers` / `vi.setSystemTime` to check
    millisecond ordering.
  - Both of the plan's breaks are recorded. The third break (variant) is a reasonable addition.
- **Correctness probes** (Node 24.13.1, against the real `ids.ts`):
  - 200,000 draws: none failed the regex and there were no duplicates.
  - Hex digit 12 is always `7`. Digit 16 takes exactly `8`/`9`/`a`/`b`, uniformly.
    `variantByte % 4` has no modulo bias, because 256 divides by 4.
  - The other 18 random hex digits are uniform. That gives 74 random bits in total (12 `rand_a`,
    2 + 60 `rand_b`), as RFC 9562 §5.7 specifies.
  - `Date.now()` of 0, 1, 2^48−1 and 1796819696789 each round-trips through the first 48 bits.
  - 10,000 IDs all pass `z.uuid({ version: "v7" })` from the repo's own zod, which is the schema
    the API will use for `PUT /notes/:id` (decision 7). Client and API therefore agree.
- **Tests.**
  - I reproduced all three entries in `red-tests.md` with the exact edits recorded there:
    - version 4 makes "gives a different lowercase UUIDv7 every time" fail, 1 failed / 2 passed;
    - a timestamp from `Math.random()` makes both timestamp tests fail, 2 failed / 1 passed;
    - variant `cdef` makes the format test fail, 1 failed / 2 passed.
  - Further breaks the tests also catch:
    - `toUpperCase()` fails the format test;
    - all-zero random bytes fail the uniqueness test (`expected 4 to be 50`);
    - a timestamp in seconds instead of milliseconds fails both timestamp tests.
  - After each break the file was restored and `cmp` confirmed it byte-identical.
  - The tests do not use `vi.mock` or `vi.spyOn`. Fake timers are reset in `afterEach`.
- **Manual steps.**
  - Step 1 (`node .../draw-ids.mjs`) printed 5 IDs tagged `uuidv7` with increasing timestamps, then
    `sorted equals drawn: true` and `exit=0`. Apart from finding 1, its Expect matches the output.
  - Step 2 gave `Tests  3 passed (3)`.
  - Deviation 2 asked for a Node one-liner. A short script that is committed to the evidence folder
    serves the same purpose and is easier to run.
  - The "Not covered" notes are accurate: order within one millisecond is random, and stored v4
    IDs keep their old form.
- **Hand-off.** There is no `HANDOFF.md`. `http-notes-contract` uses fixed UUIDv7 constants rather
  than `randomIds`, so it needs nothing from this node beyond what the plan already says. I find no
  missing note.
- **Evidence.** Every claim in `SUMMARY.md` has a log behind it. The logs match my reruns. There are
  no screenshots to open (no UI change).
- **Other consumers.** `randomIds` also feeds chat conversation and message IDs through `main.tsx`.
  None of them depends on the v4 format, and the `apps/web` tests use their own sequential IDs.
