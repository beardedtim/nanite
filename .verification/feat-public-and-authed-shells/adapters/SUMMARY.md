# Summary: adapters

Baseline (`00-baseline.log`, `00-baseline-slow.log`, at `88cf90b`): adapters unit 144 passed (12 files);
`pnpm test:slow` exit 1, api 50 passed, adapters 22 passed + 1 failed
(`expected [ 'GET /v0/manifest' ] to strictly equal []`, the expected failure the api-manifest hand-off named).

After: adapters unit 164 passed (14 files); `pnpm test:slow` exit 0, api 50, adapters 37 (3 files).

## Files changed (all under `packages/adapters/`)

New:
- `shared/accessToken.ts`: `AccessTokenSource`.
- `oidc/oidcAccessToken.ts`, `oidc/oidcAccessToken.test.ts`: `createOidcAccessToken(manager)`.
- `http/httpManifestApi.ts`: `createHttpManifestApi`, `HttpManifestOptions`, zod wire schema; its `z.enum` of known Section IDs is built from `shared/sectionIds.ts`.
- `shared/sectionIds.ts` (fix round 1): `everySectionId`, the one list of known Section IDs both Manifest adapters use, checked with `satisfies readonly SectionId[]` and with a type that fails to compile when a `SectionId` is missing.
- `http/httpManifestApi.contract.test.ts`: contract tests against the real API in process.
- `http/responses.ts`: `errorText`, `describeCause`, `apiRoot`, shared by both HTTP adapters.
- `http/routes.contract.test.ts`: every offered route has an owner; every owned route is offered.
- `http/test/contract.ts`: `offeredRoutes`, `offered`, `matches`, `recording`, `failingOnLog` (moved).
- `http/test/routeOwners.ts`: `RouteOwner`, `routeOwners`, `routesOwnedBy`.
- `memory/inMemoryManifestApi.ts`, `memory/inMemoryManifestApi.test.ts`: `createInMemoryManifestApi`, `InMemoryManifestOptions`, `InMemoryManifestApi`.

Changed:
- `oidc/oidcIdentity.ts`: `OidcUser.access_token` (naming-convention biome-ignore).
- `oidc/testManager.ts`: `oidcUser()` default `access_token` (`aliceAccessToken`).
- `oidc/oidcManager.test.ts`: one test reading the token through the real `UserManager`.
- `http/httpNotesRepository.ts`: uses `http/responses.ts` (no behaviour change; its contract tests pass unchanged).
- `http/httpNotesRepository.contract.test.ts`: helpers moved out; `unusedOnPurpose` gone; last test now `uses every route it owns`.
- `index.ts`: exports both factories, their option types, `InMemoryManifestApi`, `createOidcAccessToken`, `AccessTokenSource`.

Nothing outside `packages/adapters/` changed (the A4 probe on `services/api/src/v0/routes.ts` was restored, `cmp` identical).

## Claims and evidence

| Claim | Evidence |
| ----- | -------- |
| A2, A3, A4, A6, A22, A23 pass | `criteria.md` and the files it names |
| The adapters work end to end through the public entry (HTTP against the in-process API with the production JWT verifier; OIDC token source; in-memory API) | `adapters-demo.log` (script `adapters-demo.mts`) |
| Every new test guards its behaviour (28 mutations + 2 A4 probes all red, all restored) | `red-tests.md`, `red-tests.log`, `a4-*.log` |
| Unit and slow suites are stable | `repeat-runs.log` (3 × unit, 3 × `pnpm test:slow`, all exit 0) |
| A `SectionId` missing from the adapters' list fails to compile (fix round 1) | `section-list-probe.log` (script `section-list-probe.sh`), `red-tests.md` R1 |
| `pnpm fmt` changed nothing further; `pnpm code-check` exit 0, no warnings | `check.log` (fix round 1: the first run, `check-collision-run.log`, failed only in `packages/components` with the known port-23315 "Failed to fetch dynamically imported module" collision and no assertion failure; rerun once, exit 0) |

## Deviations from the plan

1. **`http/responses.ts`**: `errorText`, the cause description and the trailing-slash strip moved out of
   `httpNotesRepository.ts` and are shared with the Manifest adapter, rather than copied. Adapters may
   share code with each other; the notes contract tests pass unchanged.
2. **`offered` lives in `http/test/contract.ts`** next to `offeredRoutes`, so all three contract files
   read one route table without each building an API.
3. **The in-memory API decides its answer when a load answers**, not when it is called: a held load
   reads `currentUser` and `failing` on `release()`. The plan does not say; this matches the real API,
   which reads the User when it serves the request, and lets `succeed()` affect loads still held.
4. **`calls` is a getter** returning a count (the plan says "a count of `load` calls"), so it stays live.
5. **Extra tests** beyond the plan's list: a body that fails while read → `unavailable`; the token read
   afresh each call; a token that never expires; the real `UserManager` giving `access_token`; fields the
   schema does not name ignored.
6. **Error `detail` texts** the plan leaves open: no token → `"GET /v0/manifest was not sent: there is no access token."`;
   in-memory signed out → `"No User is signed in."`; in-memory failing → `"load failed (in-memory Manifest told to fail)"`.
7. **The non-JSON, schema, unknown-Section, repeat and rejecting-`fetch` cases use a stand-in `fetch`**
   inside the contract file, since the real API never sends those answers. This follows the notes
   contract file's precedent.
8. **One shared, completeness-checked Section list** (fix round 1, REVIEW-1 should-fix): the plan asked
   for the adapter's own `z.enum` tied with `satisfies`; that let a new `SectionId` be dropped silently.
   The list moved to `shared/sectionIds.ts`, is used by both the HTTP and in-memory adapters, and its
   type fails to compile when an ID is missing. It is still a list local to the adapters, since adapters
   may only `import type` from `@nanite/use-cases`.

## Unverified

- `createOidcAccessToken` against a real Keycloak session in a browser (the real `UserManager` is tested
  only against a session written into `sessionStorage`). Covered later by A15.
