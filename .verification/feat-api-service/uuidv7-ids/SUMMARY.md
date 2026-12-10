# Summary: `uuidv7-ids`

## Files changed

- `packages/adapters/system/ids.ts`: `randomIds.next()` builds a lowercase UUIDv7 (RFC 9562 §5.7)
  from `crypto.getRandomValues` and `Date.now()`, as hex-string arithmetic with named
  constants (the repo's Biome config forbids bitwise operators and magic numbers). No new dependency.
- `packages/adapters/system/ids.test.ts`: checks format with version 7 and variant `10` plus
  uniqueness (50 draws); that the first 48 bits are the drawn millisecond (`vi.setSystemTime`); and
  that 50 IDs drawn 1 ms apart (`vi.advanceTimersByTime`) sort in draw order.

## Claims and evidence

| Claim                                                                        | Evidence                                      |
| ---------------------------------------------------------------------------- | --------------------------------------------- |
| Real IDs are lowercase UUIDv7 and sort in draw order across milliseconds     | `draw-ids.mjs`, run in `MANUAL_TEST_STEPS.md` step 1 (exit 0, `sorted equals drawn: true`) |
| `ids.test.ts` goes red with the version nibble set to 4                      | `red-tests.md`, `red-1-version.log`           |
| `ids.test.ts` goes red with the timestamp taken from `Math.random()`         | `red-tests.md`, `red-2-timestamp.log`         |
| `ids.test.ts` goes red with wrong variant bits                               | `red-tests.md`, `red-3-variant.log`           |
| `code-check` is green; adapters tests 65 → 67                                | `code-check.log`                              |

Test counts (adapters): 65 before (baseline run, matches run-plan deviation 3), 67 after (the one
`randomIds` test became three). Other packages are untouched.

## Deviations

- The plan names two breaks; a third (variant bits) was added because the test also guards them.
- `pnpm test:slow` does not exist on the feature branch yet (it arrives with `services-layer`), so
  only `pnpm code-check` was run. Expected, per run-plan deviation 3.
- No `repeat-runs.log`: the ordering test runs on fake timers, so it is not timing-sensitive.

## Unverified

none
