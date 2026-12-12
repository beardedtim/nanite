# Manual test steps: the API answers the Manifest at `GET /v0/manifest`

## Setup

From the repo root, with Docker running:

```sh
pnpm install
```

No dev server or Keycloak is needed: every step runs the API in process.

## Steps

1. `pnpm --filter @nanite/service-api test:slow`
   **Expect:** `Test Files  5 passed (5)`, `Tests  50 passed (50)`, exit code 0. (evidence: `a1-service-api-test-slow.log`)

2. `pnpm --filter @nanite/service-api exec vitest run test/v0.test.ts --reporter=verbose`
   **Expect:** 27 passing tests, all under `GET /v0/manifest` or `an unknown path under /v0`, including
   `answers the Manifest of the user the token belongs to`, three
   `names the user by their sub when the token has …` tests (no / an empty / a not-text `preferred_username`),
   eleven `answers 401 to …` tests, and two `answers 500 and logs why …` tests. No test names `/v0/hello`,
   and the unknown paths are `/v0`, `/v0/nowhere` and `/v0/manifest/deeper` (each 401 without a token, 404 with one). (evidence: `a1-service-api-test-slow.log`)

3. `pnpm --filter @nanite/service-api exec tsx ../../.verification/feat-public-and-authed-shells/api-manifest/manifest-demo.mts`
   **Expect:** these lines, where `<sub>` is `8f6f3a52-1c2d-4e5f-9a0b-1c2d3e4f5a6b`:
   - `preferred_username alice: 200 {"user":{"id":"<sub>","name":"alice"},"sections":[{"id":"notes"},{"id":"assistant"}]}`
   - `no preferred_username`, `empty preferred_username` and `preferred_username 123`: each `200` with `"name":"<sub>"` and the same `sections`
   - `no token: 401 {"error":"Sign in to use the API."}`
   - `token with no sub: 401 {"error":"Sign in to use the API."}`
   - `GET /v0/hello with a valid token: 404 {"error":"No such route."}`
   (evidence: `manifest-demo.log`)

4. `grep -rn "v0/hello" services --include=*.ts; echo "exit=$?"` (in bash; in zsh quote the glob: `--include='*.ts'`)
   **Expect:** no matches, `exit=1`. (evidence: `a2-grep.log`)

5. `bash .verification/feat-public-and-authed-shells/api-manifest/red-tests.sh`
   **Expect:** eight sections `A` to `H`, each with `vitest exit=1 (non-zero means red)` and
   `restored: byte-identical`, the last line `== all cases went red and were restored`, exit code 0, and `git status --short services` afterwards shows only this node's
   changes. (evidence: `red-tests.log`)

6. `pnpm test:slow`
   **Expect:** `services/api` passes (50 tests). It exits 1, and the ONLY failure is
   `packages/adapters` → `http/httpNotesRepository.contract.test.ts > the API and its clients > offers no route that no client adapter uses`
   with `expected [ 'GET /v0/manifest' ] to strictly equal []`. That is expected until the `adapters`
   node adds the Manifest client. (evidence: `repo-test-slow.log`)

7. `pnpm code-check`
   **Expect:** exit 0, no warnings or infos. (evidence: `check.log`)

## Not covered

- The API against a real Keycloak token (`pnpm dev:api`), A16; the orchestrator checks it at the end.
- The client side: the adapters' contract test passing with `GET /v0/manifest` (the `adapters` node).
