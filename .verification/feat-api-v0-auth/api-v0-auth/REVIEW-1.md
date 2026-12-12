# Review, round 1: node `api-v0-auth`

VERDICT: APPROVE

## Findings

### nit: `services/api/src/auth/authedRoutes.ts:6`: the auth scheme is matched case-sensitively, with exactly one space

`/^Bearer (?<token>\S+)$/u` turns away `bearer <token>`, `BEARER <token>`, `Bearer  <token>` (two
spaces) and `Bearer\t<token>`. RFC 9110 §11.1 makes the auth-scheme case-insensitive and allows
1*SP before the credentials. Probe result: a valid token sent as `bearer <token>` gets 401 (also
checked with curl against the running API on 5202). It fails closed, so it is not a security hole,
but a client library that lowercases the scheme would be refused with no hint why. Suggested:
`/^Bearer +(?<token>\S+)$/iu`. Leading and trailing whitespace is already harmless: `Headers` trims
it (probe: `" Bearer <T>"` and `"Bearer <T>   "` both 200).

### nit: `services/api/src/auth/verifyToken.ts:69`: a non-string `sub` becomes the user's ID

`jose` does not type-check `sub` on verify. A correctly signed token with `sub: 123` answers 200
`{"message":"Hello, world!","userId":123}` (probe), so `User.id` is not a string despite its type.
Only the trusted issuer can sign such a token, and Keycloak always sends a string, so the risk is
low. Suggested: `typeof payload.sub !== "string" || payload.sub === ""`.

## Deviations, judged

- **`exp` required via `requiredClaims: ["exp"]`.** Sound. Without it, `jose` skips the expiry check
  for tokens with no `exp`. Keycloak always sets `exp`, so the end-to-end check is not blocked.
  Tested, and the red check (§ X) holds.
- **An empty `sub` counts as missing.** Sound, and in the spirit of the plan's rule. See the nit
  above for the non-string case.
- **Extra tests** (Bearer with no token, an `aud` array, `/v0` and `/v0/hello/deeper`, 503 and
  unreachable key set). All useful. Each would catch a real regression: the `aud` array matches
  Keycloak's shape, and the 503 test is the one that catches `instanceof JOSEError`.
- **The contract-test exception is a named set, `unusedOnPurpose`.** Sound. It holds exactly
  `"GET /v0/hello"`, with the comment the plan asks for. In a probe I added `GET /v0/other` and
  `GET /v0/hello/:id` to `v0Routes`, and the check failed listing exactly those two, so `/v0/*` is
  not excepted.
- **`refuseEveryToken` in `test/tokens.ts`.** Fine. The contract test defines its own inline,
  because adapters may not import the service's test helpers, and `@nanite/adapters` gains no
  dependency.

## jose error classification (checked against jose 6.3.1 in node_modules)

- Every error class in `util/errors.js` extends `JOSEError` directly, so no listed class covers an
  unlisted one through `instanceof`.
- The key-set fetch path (`jwks/remote.js`) throws `JWKSTimeout`, a bare `JOSEError` (non-200,
  which also covers a redirect because of `redirect: "manual"`, and unparsable JSON), raw `fetch`
  errors (`TypeError: fetch failed`), and `JWKSInvalid` from `createLocalJWKSet`. None is on the
  list. Probed every one through `createApi`, and all answer 500 with the cause logged:
  - `JWKSTimeout` (hanging server, `timeoutDuration: 300`)
  - `JOSEError` for a bad body
  - `JOSEError` for a 302
  - `JWKSInvalid` for `{nope:1}`
  - `JWKSInvalid` for a private key in the set
  - `TypeError` for an RSA key that is too small
  - `ECONNREFUSED` (the committed test)
- The listed `JOSENotSupported` can only come from the token. `jwkToKey`'s throw cannot be reached,
  because candidates are already filtered by `entry.kty`. `local.js`'s "Unsupported alg" cannot be
  reached either: `jws_verify.js` checks the `algorithms` allowlist before it calls the key
  function. That leaves `validateCrit`. Probe: a `crit: ["foo"]` header gives 401.
- `JWKSNoMatchingKey`: `remote.js` refetches once after the cooldown. If that refetch fails, it
  throws the fetch error (500), not `JWKSNoMatchingKey`. Correct.
- Algorithm pinning holds. Probes with `alg: none`, `HS256` (with the trusted `kid`) and an unknown
  `alg` all give 401 and log nothing. The other probes that give 401 and log nothing: no `kid`, an
  unknown `kid`, bad base64, a payload that is not an object, a 100 kB token, `nbf` in the future,
  and `exp: null`.

## No path under /v0 skips the middleware

Probed without a token:

- 401 for every method on `/v0/hello`: GET, HEAD, OPTIONS and POST.
- 401 for these paths: `/v0/`, `/v0//hello`, `/v0/hello/`, `/v0/%68ello`, `/%760/hello`,
  `/notes/../v0/hello`, `/v0/./hello`, and `?query` and `#fragment` forms.
- 404, because they never reach `/v0` routing: `/V0/hello`, `/v0%2Fhello`, `//v0/hello` and
  `/v0;x/hello`.

With a valid token, the encoded variants reach `hello` (200) only after the middleware runs. No
request reached the handler without a user.

## Commands run

- `timeout 300 pnpm code-check` in the worktree.
  - First run: exit 1. All 7 `apps/web` browser test files failed with "Failed to fetch dynamically
    imported module". It ran at the same time as my scratch copy and probe run. This node does not
    touch `apps/web`.
  - Rerun on its own: **exit 0**. Prettier clean, Biome no diagnostics, types clean, all suites
    passed (`apps/web` 33/33).
  - I put the first failure down to load, not to this change.
- `timeout 600 pnpm test:slow`: **exit 0**. `services/api` 43 passed, `packages/adapters` 20 passed.
- I reproduced three red tests in a scratch copy:
  - § E (`instanceof JOSEError`) fails "answers 500 … other than 200".
  - § C (any scheme) fails "a scheme other than Bearer".
  - § R (exception removed) fails with `["GET /v0/hello"]`.
  - All three match `red-tests.md`.
- Manual steps 1–8, run in a scratch copy on port 5202 (the steps say 5201, the node's port).
  - Statuses: 401, 401, 401, 500 (logs `TypeError: fetch failed` / `ECONNREFUSED 127.0.0.1:5209`),
    401, 200 `[]`, 404.
  - `OIDC_ISSUER=not-a-url` exits with `✖ OIDC_ISSUER must be a URL.`.
  - All as written.

## Also checked and sound

- The scope matches the DAG row: the catalog entry with a services-only comment, the lockfile (only
  `jose@6.3.1`), `config.ts` (zod, defaults so `dev:api` needs no env), the checker, `authedRoutes`,
  `v0Routes`, and the wiring in `api.ts` / `main.ts` / `index.ts`. `/notes` is unchanged and
  public. No file belongs to `keycloak-dev`.
- Auth does not switch off when config is missing: `verifyToken` is required in `ApiDependencies`.
- Layers are respected: `jose` is used only in `services/api`, and the adapters contract test
  imports only types from the service entry.
- The tests run the production `createJwtVerifier` with `createLocalJWKSet` and real
  `createRemoteJWKSet`, at the HTTP seam, with no mocks or spies. The `User` term matches the
  glossary.
- `MANUAL_TEST_STEPS.md`: every new behaviour has a step that can be run, and the Expect lines
  match the real output. `HANDOFF.md` covers everything the end-to-end check needs: env defaults,
  exact `iss`, the `aud` array, RS256, the `kid` refetch, and the 500 while Keycloak starts.
- `SUMMARY.md` claims only what its logs show, and lists the unverified parts honestly (the red
  checks ran before `requiredClaims`; `JWKSTimeout` was not tested, and my probe confirms it gives
  500).
