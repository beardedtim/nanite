# Red tests: adapters

Every case was run by `red-tests.sh` (in this folder; run from the repo root with
`bash .verification/feat-public-and-authed-shells/adapters/red-tests.sh`, Docker running). For each,
the script backs the file up into a `mktemp -d` folder, applies one deliberate bug, runs the guarding
test file, then restores the file and checks it with `cmp`. Full output: `red-tests.log`
(summary at its end: `not red or not restored: 0`, `red: 28`). The two A4 probes are in
`a4-route-probes.sh` / `a4-unused-route.log` / `a4-unoffered-route.log`.

| # | Behaviour | Bug | Test that went red | Failure excerpt | Restore |
| - | --------- | --- | ------------------ | --------------- | ------- |
| 1 | token source resolves the stored token | `return user.access_token;` → `return "not-the-token";` | `oidcAccessToken.test.ts` › resolves the stored User's access token (+2) | `expected 'not-the-token' to be 'alice-access-token'` | cmp identical |
| 2 | no User → `undefined` | drop `user === null \|\| ` | › resolves undefined when no User is stored | `promise rejected "TypeError: Cannot read properties of null…"` | cmp identical |
| 3 | expired → `undefined` | `user.expired === true` → `=== 'never'` | › resolves undefined when the stored User's token has expired | `expected 'alice-access-token' to be undefined` | cmp identical |
| 4 | `getUser` rejects → `undefined` | `} catch {` → `} catch (cause) { throw cause;` | › resolves undefined when the stored User cannot be read | `promise rejected "DOMException{}" instead of resolving` | cmp identical |
| 5 | real `UserManager` gives `access_token` | return `user.profile` instead | `oidcManager.test.ts` › gives the stored session's access token to send to the API | `expected { sub: 'user-1', …(1) } to be 'access-token'` | cmp identical |
| 6 | in-memory default Manifest | default User `{ id: "x", name: "x" }` | `inMemoryManifestApi.test.ts` › answers a test User with every Section by default | `expected { ok: true, … } to strictly equal …` | cmp identical |
| 7 | `unauthorized` while `currentUser` is `undefined` | answer the test User instead | › answers unauthorized while no User is signed in… | `expected { ok: true, … } to strictly equal { ok: false, … }` | cmp identical |
| 8 | fixed `manifest` wins over `currentUser` | fixed only when no `currentUser` | › answers a fixed manifest instead of one for the current User | strict-equal mismatch | cmp identical |
| 9 | `failing` | condition never true | › answers unauthorized/unavailable/unreadable on every load while failing (3) | `expected { ok: true, … } to strictly equal { ok: false, … }` | cmp identical |
| 10 | `succeed()` | `failing = undefined;` removed | › answers the Manifest after succeed(); › answers what holds when it is released | `expected { ok: false, … } to strictly equal { ok: true, … }` | cmp identical |
| 11 | `holding` | condition never true | › answers no load until release(), then every waiting one | `expected true to be false` | cmp identical |
| 12 | `release()` lets later loads through | `holding = false;` removed | › answers later loads at once after release(); › counts every load (times out) | `expected false to be true`; `Test timed out in 15000ms` | cmp identical |
| 13 | `calls` | `calls += 1;` removed | › counts every load, held and failed ones included | `expected +0 to be 1` | cmp identical |
| 14 | answers a copy | `return ok(fixed);` | › keeps its Manifest when a caller changes one it was given or answered | strict-equal mismatch | cmp identical |
| 15 | stores a copy | keep `options.manifest` itself | same test | strict-equal mismatch | cmp identical |
| 16 | sends `Authorization: Bearer <token>` (A23) | `Bearer` → `Token` | `httpManifestApi.contract.test.ts` › loads the signed-in User's Manifest, sending the access token as a Bearer token (+2) | `expected { ok: false, … } to strictly equal { ok: true, … }` | cmp identical |
| 17 | no token → no request | `token === undefined` → `=== "never"` | › answers unauthorized, and sends no request, when there is no access token | strict-equal mismatch | cmp identical |
| 18 | 401 → `unauthorized`, 500 → `unavailable` | `===` → `!==` | › answers unauthorized when the API refuses the token; › reports … unavailable when the API fails | strict-equal mismatch | cmp identical |
| 19 | rejecting `fetch` → `unavailable` | catch rethrows | › reports a request that cannot be sent as unavailable | `promise rejected "TypeError: fetch failed"` | cmp identical |
| 20 | body read failure → `unavailable` | kind → `unreadable` | › reports a body that fails while it is read as unavailable | strict-equal mismatch | cmp identical |
| 21 | non-JSON → `unreadable` | kind → `unavailable` | › reports a body that is not JSON as unreadable | strict-equal mismatch | cmp identical |
| 22 | schema failure → `unreadable` | `name: z.string()` (no `.min(1)`) | › reports a body that fails the schema as unreadable | `expected { ok: true, … } to strictly equal { ok: false, … }` | cmp identical |
| 23 | unknown Section IDs dropped | keep every ID | › drops Section IDs this app does not know… | strict-equal mismatch | cmp identical |
| 24 | repeats keep first place (A23) | `new Set(` → `Array.from(` | › keeps a Section listed twice once, in its first place | strict-equal mismatch | cmp identical |
| 25 | trailing slashes dropped (A23) | `const root = baseUrl;` | › reaches /v0/manifest from a baseUrl with trailing slashes | `Error: the client uses a route the API does not offer: GET ///v0/manifest` | cmp identical |
| 26 | every owned route is offered | add `"GET /v0/gone": "manifest"` to `routeOwners` | `routes.contract.test.ts` › offers every route a client adapter owns | `expected [ 'GET /v0/gone' ] to strictly equal []` | cmp identical |
| 27 | notes uses every route it owns | `"GET /v0/manifest": "notes"` | `httpNotesRepository.contract.test.ts` › uses every route it owns | `expected [ 'GET /v0/manifest' ] to strictly equal []` | cmp identical |
| 28 | manifest uses every route it owns | `"GET /notes": "manifest"` | `httpManifestApi.contract.test.ts` › uses every route it owns | `expected [ 'GET /notes' ] to strictly equal []` | cmp identical |
| A4a | every offered route has an owner | add `GET /v0/unused` to `v0Routes` | `routes.contract.test.ts` › offers no route that no client adapter owns | `expected [ 'GET /v0/unused' ] to strictly equal []` (`a4-unused-route.log`) | cmp identical |
| A4b | client uses only offered routes | path → `/v0/manifests` | `httpManifestApi.contract.test.ts` (10 tests) | `Error: the client uses a route the API does not offer: GET /v0/manifests` (`a4-unoffered-route.log`) | cmp identical |
| R1 | known-Section list is complete (fix round 1) | `SectionId` gains `"calendar"` (in `packages/use-cases/manifest/manifest.ts`) | `pnpm --filter @nanite/adapters check:types` exit 1 | `shared/sectionIds.ts(15,14): error TS2322: Type 'readonly ["notes", "assistant"]' is not assignable to type '"calendar"'`, and so both users of the list fail: `http/httpManifestApi.ts(11,37): error TS2769` (`z.enum(everySectionId)`) and `memory/inMemoryManifestApi.ts(16,5): error TS2322` (`section-list-probe.log`, script `section-list-probe.sh`) | cmp identical |

Before fix round 1 the same probe compiled cleanly (REVIEW-1.md): each adapter had its own list,
checked only with `satisfies`/an annotation. Both adapters now read one list, `shared/sectionIds.ts`
`everySectionId`, whose type is `"calendar"` (any unlisted ID) unless the list is complete.

Not separately red: the move of `offeredRoutes`, `matches`, `recording`, `failingOnLog` to
`http/test/contract.ts` and of `errorText`/`describeCause`/`apiRoot` to `http/responses.ts` is a
refactor of existing, already-tested code; `recording` and the ownership check are shown red by A4a/A4b
and #25–28, and the notes contract tests (22) pass unchanged.
