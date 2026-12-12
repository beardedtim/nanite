# Manual test steps: access token source, HTTP and in-memory Manifest adapters, contract test layout

## Setup

From the repo root, with Docker running (the slow tests start their own ParadeDB container):

```sh
pnpm install
```

No dev server, database or Keycloak is needed. Run every step from the repo root, in bash (in zsh,
quote `--include` globs as shown).

## Steps

1. `pnpm --filter @nanite/service-api exec tsx ../../.verification/feat-public-and-authed-shells/adapters/adapters-demo.mts`
   **Expect:** exit 0 and these lines (the user ID is `8f6f3a52-1c2d-4e5f-9a0b-1c2d3e4f5a6b`):
   - `http alice's token: {"ok":true,"value":{"user":{"id":"8f6f…","name":"alice"},"sections":["notes","assistant"]}}`, then `requests sent: GET /v0/manifest authorization=Bearer eyJhb…`
   - `http alice's token, baseUrl with trailing slashes:` the same result, and the request path is `GET /v0/manifest`
   - `http no token: {"ok":false,"error":{"kind":"unauthorized","detail":"GET /v0/manifest was not sent: there is no access token."}}`, then `requests sent: none`
   - `http a token the API refuses: … "kind":"unauthorized","detail":"GET /v0/manifest failed with 401: Sign in to use the API."`
   - `oidc token, stored User: "the-access-token"` and `oidc token, stored User, token never expires: "the-access-token"`
   - `oidc token, no stored User: undefined`, `oidc token, expired token: undefined`, `oidc token, getUser rejects: undefined`
   - `memory default: … {"id":"user-test","name":"test"},"sections":["notes","assistant"]`
   - `memory currentUser signed out: … "kind":"unauthorized","detail":"No User is signed in."`, then `memory currentUser alice: … {"id":"user-1","name":"alice"} …`
   - `memory holding: answered before release? false; calls=1`, then `memory after release: … "kind":"unavailable","detail":"load failed (in-memory Manifest told to fail)"`, then `memory after succeed: {"ok":true,…}; calls=2`
   (evidence: `adapters-demo.log`)

2. `grep -rn "v0/hello" services packages apps --include='*.ts' --include='*.tsx'; echo "exit=$?"`
   **Expect:** no matches, `exit=1`. (A2; evidence: `a2-grep.log`)

3. `pnpm --filter @nanite/adapters test`
   **Expect:** `Test Files  14 passed (14)`, `Tests  164 passed (164)`, exit 0. To see the names:
   `cd packages/adapters && pnpm exec vitest run --project browser --reporter=verbose; cd ../..` lists
   6 `createOidcAccessToken` tests (stored token; token that never expires; read afresh each time;
   `undefined` for no User, an expired token, a `getUser` that rejects), `createOidcManager › gives the
   stored session's access token to send to the API`, and 13 `createInMemoryManifestApi` tests
   (default; `currentUser` and `unauthorized` while it returns `undefined`; fixed `manifest` wins;
   `failing` ×3; `succeed()`; holding ×3; `calls`; copies). If it fails only with "Failed to fetch
   dynamically imported module: http://localhost:23315/…", another worktree's browser run collided;
   rerun once. (A6, A22; evidence: `unit-tests.log`)

4. `pnpm test:slow`
   **Expect:** exit 0; `services/api` `Tests  50 passed (50)`; `packages/adapters` `Test Files  3 passed (3)`,
   `Tests  37 passed (37)`. (A3, A23; evidence: `slow-tests.log`)

5. `cd packages/adapters && pnpm exec vitest run --project contract --reporter=verbose; cd ../..`
   **Expect:** exit 0, 37 passing, including in `http/httpManifestApi.contract.test.ts`:
   `loads the signed-in User's Manifest, sending the access token as a Bearer token`,
   `reaches /v0/manifest from a baseUrl with trailing slashes`,
   `answers unauthorized, and sends no request, when there is no access token`,
   `answers unauthorized when the API refuses the token`,
   `reports the status and the API's error as unavailable when the API fails`,
   `reports a request that cannot be sent as unavailable`,
   `reports a body that fails while it is read as unavailable`,
   `reports a body that is not JSON as unreadable`, `reports a body that fails the schema as unreadable`,
   `drops Section IDs this app does not know, and fields it does not read`,
   `keeps a Section listed twice once, in its first place`, and last `httpManifestApi and the API › uses every route it owns`;
   in `http/routes.contract.test.ts`: `offers no route that no client adapter owns` and
   `offers every route a client adapter owns`; and last in `http/httpNotesRepository.contract.test.ts`:
   `httpNotesRepository and the API › uses every route it owns`. (A3, A23; evidence: `contract-verbose.log`)

6. `bash .verification/feat-public-and-authed-shells/adapters/a4-route-probes.sh; echo "exit=$?"`
   **Expect:** (takes a few minutes: two full `pnpm test:slow` runs)
   - `== a4-unused-route.log`, a line with `AssertionError: expected [ 'GET /v0/unused' ] to strictly equal []`, `PROBE FAILED THE RUN AS EXPECTED`, `restore: cmp identical (services/api/src/v0/routes.ts)`
   - `== a4-unoffered-route.log`, a line with `Error: the client uses a route the API does not offer: GET /v0/manifests`, `PROBE FAILED THE RUN AS EXPECTED`, `restore: cmp identical (packages/adapters/http/httpManifestApi.ts)`
   - `exit=0`, and `git status --short services packages/adapters/http/httpManifestApi.ts` shows no change to `services` (A4; evidence: `a4-unused-route.log`, `a4-unoffered-route.log`)

7. `bash .verification/feat-public-and-authed-shells/adapters/red-tests.sh; echo "exit=$?"`
   **Expect:** (several minutes) the last lines `not red or not restored: 0` and `red: 28`, then `exit=0`;
   every `RESULT:` line in `red-tests.log` reads `RED`, every `restore:` line `cmp identical`, and
   `git status --short packages` shows the same files as before. (evidence: `red-tests.log`, `red-tests.md`)

8. `bash .verification/feat-public-and-authed-shells/adapters/repeat-runs.sh; echo "exit=$?"`
   **Expect:** three unit runs at 164 passed and three slow runs (api 50, adapters 37), each `exit=0`,
   then `failed runs: 0` and `exit=0`. (evidence: `repeat-runs.log`)

9. `bash .verification/feat-public-and-authed-shells/adapters/section-list-probe.sh; echo "exit=$?"`
   **Expect:** lines including
   `shared/sectionIds.ts(15,14): error TS2322: Type 'readonly ["notes", "assistant"]' is not assignable to type '"calendar"'.`,
   an `error TS2769` in `http/httpManifestApi.ts` and an `error TS2322` in `memory/inMemoryManifestApi.ts`,
   then `check:types exit=1`, `restore: cmp identical (packages/use-cases/manifest/manifest.ts)`, and
   `exit=0`; `git status --short packages/use-cases` shows nothing. (evidence: `section-list-probe.log`)

10. `pnpm code-check; echo "exit=$?"`
   **Expect:** `exit=0`, with no warnings or infos. (evidence: `check.log`)

## Not covered

- The web app's use of these adapters (`renderApp`, `main.tsx` wiring): the `web-shells` node.
- `createOidcAccessToken` against a real Keycloak session in a browser (A15, checked at the end).
- `packages/adapters/AGENTS.md` and `.docs/**` still name the old single contract file: the `docs` node.
