# Summary: api-manifest

## Files changed

- `services/api/src/auth/verifyToken.ts`: `User` gains `name`; `createJwtVerifier` sets it to
  `preferred_username` when that is non-empty text, else `sub`. Missing, empty or non-text `sub`
  still gives `undefined`.
- `services/api/src/manifest/manifest.ts` (new): `Manifest`, `Section`, `manifestFor(user)`.
- `services/api/src/v0/routes.ts`: `GET /v0/manifest` added; `GET /v0/hello` and its comment removed.
- `services/api/test/v0.test.ts`: tests moved from `/v0/hello` to `/v0/manifest`; new 200-body test
  and three name-fallback tests; `/v0/hello/deeper` in the unknown paths replaced by `/v0/manifest/deeper`.
- `services/api/index.ts`: unchanged (still exports `User` and `VerifyToken`).

## Claims and evidence

| Claim | Evidence |
| ----- | -------- |
| Baseline: 5 files, 47 tests passed (v0.test.ts: 24) | `00-baseline.log` |
| After: 5 files, 50 tests passed (v0.test.ts: 27) | `a1-service-api-test-slow.log` |
| 5 consecutive clean runs | `repeat-runs.log` |
| Every new or moved test behaviour goes red with one bug, files restored byte-identical; the script exits 1 if any case does not | `red-tests.md`, `red-tests.log` |
| The real API (in process, production verifier) answers the Manifest, falls back to `sub`, 401s, and 404s `/v0/hello` | `manifest-demo.log` |
| No `v0/hello` in `services/**/*.ts` | `a2-grep.log` |
| Repo-wide `pnpm test:slow` fails only in the adapters' unused-route check, naming `GET /v0/manifest` (expected) | `repo-test-slow.log` |
| `pnpm code-check` exits 0, no warnings or infos; this includes the adapters' type check, so `refuseEveryToken` still type-checks | `check.log` |

## Deviations

- The test tokens name the `preferred_username` claim through a `username` constant and computed
  keys (`{ [username]: "alice" }`), as `packages/adapters/oidc/testManager.ts` does, because Biome's
  `useNamingConvention` flags `preferred_username` as an object key.
- The plan says the unknown-path list "drops `/v0/hello/deeper`". It now holds `/v0/manifest/deeper`
  instead (fix round 1), so a deeper path under a real route is still checked: 401 without a token,
  404 with one.

## Unverified

- The route against a real Keycloak token and the dev API (A16, checked by the orchestrator).
