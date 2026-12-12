# Review 1: node `scripted-start`

VERDICT: APPROVE

## Findings

No blockers and nothing to fix before merging. Two nits:

- **nit** `packages/adapters/memory/scriptedAssistant.ts:241-243`: the `echoStartWaitMs` docblock
  says it is "Shorter than the Composer's guard against an early Stop". Nothing ties the two
  values together. If someone raises `echoStartWaitMs` past `stopGuardMs` (400 ms,
  `packages/widgets/composer/stopGuard.ts:6`), or lowers the guard below it, the comment becomes
  false without any warning. Adapters can't import widgets, so a comment is the only option here.
  It is accurate today and the risk is low.
- **nit** `packages/adapters/memory/scriptedAssistant.ts:37`: the error for a `start` after text
  reads "The Reply starts by itself when it first says something". It explains why the step is
  wrong, but it never says that `start` must come before the first text. A script author who sees
  `→ at [1]` has to work out the fix. Something like "`start` must come before the first text"
  would be clearer.

## Deviations, judged

1. **`superRefine` for the order rules.** Sound. It runs inside `parseSteps`, before any chunk is
   sent. It reuses the existing "invalid script" message and `z.prettifyError`, and it reports the
   index of the bad step. When a step fails the union, zod skips the refinement, but the script
   still fails as invalid (probe: `[{nope:1},{start:true},{start:true}]` reports only `[0]`).
2. **The name `startReply`.** Fine. It reads well, and it avoids a Biome `noShadow` clash with the
   `start` loop variable in `chunksOf`.
3. **The Stop guard is 400 ms.** I confirmed `stopGuardMs = 400` in
   `packages/widgets/composer/stopGuard.ts:6`. The 500 ms is `pastStopGuardMs` in
   `apps/web/test/assistantFakes.ts:10`. The echo's 300 ms pause is below both, so the plan's
   reasoning still holds.
4. **The explicit `{ start: true }` in `echoScript`.** Fine. It produces the same chunks as the
   implied start would, and it states what the script means. Its timing is checked by
   "waits before it starts".

**An order check in an adapter, given that adapters hold no business rules:** fine. The rules
check the scripted fake's own input format. It is a schema the adapter owns for data it reads,
which `ARCHITECTURE.md` places in adapters ("adapters own the schemas for data they read"). The
domain rule, that any chunk starts the Reply and a second `started` is ignored, stays in
`sendMessage`.

## Design §6: checked and sound

- `start` has its own branch, and the chain ends in `step satisfies never`
  (`scriptedAssistant.ts:157-167`). The red test that removed the `hang` branch gave TS1360.
- The script rules are checked in `parseSteps` through `scriptSchema`. A broken script throws
  before the first chunk.
- I ran these probe scripts through the real adapter, from `index.ts`:

  | Script | Result |
  | --- | --- |
  | `[{say:""},{start:true},{say:"x"}]` | `started, partStarted, delta "x", partFinished, finished` (valid; the empty say is not text) |
  | `[{start:true},{say:""},{start:true}]` | invalid, "can start only once → at [2]", no chunks |
  | `[{fail:"x"}]` | throws `x` with no chunks, so no `started` |
  | `[{say:""},{fail}]` | no chunks |
  | `[{say:"",chunkSize:2},{start:true},{say:"x"}]` | valid |
  | `[{say:" "},{start:true}]` | invalid (whitespace is text, which matches `chunksOf`) |
  | `[{start},{wait 50}]`, aborted at 10 ms | `started`, then a rejection with the reason |
  | `[{wait 50},{say}]`, aborted at 10 ms | rejection only, no `started` |
  | `[{start:false}]` | invalid |
  | `[{start:true,x:1}]` | invalid |
  | `[start,start,start]` | invalid, with two issues |
  | `[say x,start,start]` | invalid, with both rule issues |
  | `[]` | `started, finished` |

- The implied `started` comes just before the first non-empty `say`, through `startReply` inside
  the chunk loop, or just before `finished`. When the Part is open, `started` is already true, so
  the order is `partFinished, finished` with no stray `started`.
- `echoScriptWith(waitMs, startWaitMs)` and `echoStartWaitMs = 300` are exported from `index.ts`.
  The only other caller is `apps/web/src/main.tsx`, which uses `echoScript` and is unaffected.
- The `ScriptStep` and `createScriptedAssistant` docblocks match the behaviour.

## Tests

- Every exact chunk list in `scriptedAssistant.test.ts` and `echoScript.test.ts` now starts with
  `started` and still uses `toStrictEqual`, so the full order is pinned. The timing tests gained
  one extra `next()` where they now pull past `started`.
- I reproduced four red tests in a scratch copy:
  - Empty `say` counted as text: "accepts a start after a say with no text" failed.
  - `startReply` before `finished` removed: "starts just before finishing, with no Part…" failed.
  - Echo `{ wait: 0 }`: "waits before it starts" failed.
  - A mutation of my own, `started = true` removed from the refinement: "fails before sending
    anything when it starts twice" failed.

  Each run was `1 failed | 77 passed`, and the file was restored byte-identical (`cmp`).
- The fake-timer echo tests are deterministic. `settlesAfter` advances `ms - 1`, then `1`, under
  `vi.useFakeTimers()`/`useRealTimers()` in `beforeEach`/`afterEach`, with no real time involved.
  `echoScript.test.ts` and `scriptedAssistantTiming.test.ts` passed 5 runs in a row (10/10 each),
  which matches `repeat-runs.log`.
- The tests use no spies or mocks and test at the port's seam, as `TESTING.md` requires.

## Code-check

I ran `timeout 300 pnpm code-check` in the worktree, with output sent to a file rather than piped.
It exited **0**, with no lint or format diagnostics. Test counts: use-cases 166, components 34,
adapters 78, widgets 39, features 60, apps/web 33. These match `code-check.log` and `SUMMARY.md`.

## Evidence and hand-off

- `MANUAL_TEST_STEPS.md`: each step is a single runnable command, and its Expect matches
  `manual-run.log` (eight scripts, `ALL OK`, `exit=0`, echo `started` at about 301 ms, words 40 ms
  apart). The `tsx` it borrows from `services/api` works; I used it for my probes. It honestly
  says that nothing is visible on screen until `transcript-phases`.
- `SUMMARY.md` claims only what its logs show. The scope stays within `packages/adapters/memory/*`
  and `index.ts`.
- `HANDOFF.md` gives `app-journeys` what it needs: `[{ hang: true }]` stays Waiting with no
  `started`, the script rules, the new two-argument `echoScriptWith`, and the 400/500 ms guard
  facts.

## Hygiene

I deleted the scratch copy and the probe scripts. No processes of mine are running. The `vitest`
processes still running belong to another node's review (`tp-copy`, the transcript), not to me.
The worktree is unchanged apart from this file.
