# Review: step 2, round 2 (scripted Assistant adapter)

VERDICT: APPROVE

Both round 1 should-fix items are resolved, the abort-between-steps gap is guarded by tests, and
`pnpm code-check` is green. The two remaining nits are acceptable as left.

## `pnpm code-check`

Ran it unpiped on the current tree (with REVIEW-1.md present): **exit 0**. Adapters 65/65,
use-cases 119, components 14, widgets 17, features 40, apps/web 25. No lint warnings.

## Round 1 findings

1. **Abort between a wait and the next step (should-fix): fixed.** `scriptedAssistant.ts:25-28`
   and `:45-48`: `sleep` and `hangUntilAborted` now reject at once when the signal has already
   aborted. I re-ran my scratch probes on the new source:
   - `[{wait:10},{hang:true}]` with the abort right after a sync timer fire now settles;
   - `[{wait:10},{wait:1000},{say:"x"}]` now settles, with 0 timers left.

   The two new timing tests guard it. I removed both guards in a scratch copy, and both tests went
   red ("expected false to be true"). Each test targets one function's guard.

2. **SUMMARY.md formatting (should-fix): fixed.** `check:fmt` passes, and the `code-check.log`
   timestamp (19:17) is now later than SUMMARY.md (19:16).
3. **`.finite()` (nit): fixed.** It is now `.max(2_147_483_647)`, as `longestWaitMs`. The new test
   "refuses a wait longer than a timer can last" went red when I removed `.max` in scratch.
4. **UTF-16 `chunkSize` slicing (nit): left as is.** It is recorded in SUMMARY.md. Fine for a fake.
5. **Eager `script(messages)` (nit): left as is.** It is recorded. Fine, because `sendMessage`
   catches both.
6. **Unhandled rejection in `echoScript.test.ts` (nit): fixed.** It now calls
   `next.then(settle, settle)`.

## Re-checked

- **End to end with the real `sendMessage`** (scratch probe), with the same results as round 1:
  - `say`, then `hang`, then abort gives `replyStopped`;
  - `say`, then `fail` gives `partFinished`, then `replyFailed`;
  - `say`, `wait`, `say` gives one Part, then `replyFinished`.
- **Real-timer abort during echo:** prompt (31 ms).
- **Echo of multi-line Markdown with leading and trailing whitespace:** byte-exact.

## New findings

None.
