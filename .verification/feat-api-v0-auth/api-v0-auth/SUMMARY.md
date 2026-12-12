# Summary: node `api-v0-auth` (plan steps 3–9, step 11's fmt / check / test:slow)

## Files changed

- `pnpm-workspace.yaml`: `jose: 6.3.1` in the catalog, under `# JWT and JWKS (services only)`.
- `pnpm-lock.yaml`: `jose@6.3.1` only (no other package moved).
- `services/api/package.json`: `"jose": "catalog:"` in `dependencies`.
- `services/api/src/config.ts`: `OIDC_ISSUER` (zod URL, default `http://localhost:8180/realms/nanite`)
  and `OIDC_AUDIENCE` (non-empty text, default `nanite-api`).
- `services/api/src/auth/verifyToken.ts` (new): `User`, `VerifyToken`, `JwtVerifierOptions`,
  `createJwtVerifier({ issuer, audience, keys })`.
- `services/api/src/auth/authedRoutes.ts` (new): `Authed`, `authedRoutes(verifyToken)`.
- `services/api/src/v0/routes.ts` (new): `v0Routes(verifyToken)` with the mock `GET /hello`.
- `services/api/src/api.ts`: `verifyToken` in `ApiDependencies`; `app.route("/v0", …)`.
- `services/api/src/main.ts`: builds the checker with `createRemoteJWKSet` on
  `${OIDC_ISSUER}/protocol/openid-connect/certs`.
- `services/api/index.ts`: exports the types `User` and `VerifyToken`.
- `services/api/test/tokens.ts` (new): RS256 key pair per run, `verifier()` (the production checker on
  `createLocalJWKSet`), `signToken({ claims, without, signer })`, `untrusted`, `refuseEveryToken`.
- `services/api/test/v0.test.ts` (new): 24 tests through `api.request`.
- `services/api/test/api.test.ts`, `services/api/test/notes.ts`: `createApi` gets `refuseEveryToken`.
- `packages/adapters/http/httpNotesRepository.contract.test.ts`: every `createApi` call gets an inline
  refuse-everything `VerifyToken` (no `jose`, no new dependency); `unusedOnPurpose` holds the one
  commented exception, `GET /v0/hello`, in the "offers no route that no client adapter uses" check.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| `pnpm test:slow` passes: `services/api` 47 tests (baseline 23), `packages/adapters` 20 (baseline 20) | `test-slow.log` (exit=0); baseline `../00-baseline-slow.log` |
| `GET /v0/hello` with a valid token answers 200 `{ message, userId: <sub> }` | `test-slow.log`; red: `red-tests.md` § G |
| 401 `{ error: "Sign in to use the API." }`, nothing logged, for: no header, non-Bearer scheme, Bearer with no token, malformed token, untrusted signature, expired, wrong `aud`, wrong `iss`, no `exp`, no `sub`, a `sub` that is not text | `test-slow.log`; red: `red-tests.md` § D, C, M, A, A2, A3, X, B |
| The scheme is read case-insensitively, with one or more spaces (`bearer`, `BEARER`, `Bearer` + two spaces → 200); review nit 1 | `test-slow.log`; red: `red-tests.md` § S; real API: `manual-run-curl-2.log` |
| A signed token whose `sub` is not text (`123`) answers 401; review nit 2 | `test-slow.log`; red: § U |
| An `aud` array that includes `nanite-api` is accepted (Keycloak's shape) | `test-slow.log`; red: § A4 |
| `/v0`, `/v0/nowhere`, `/v0/hello/deeper`: 401 without a token, 404 `{ error: "No such route." }` with one | `test-slow.log`; red: § D, N |
| Key set answering 503 → 500 + logged `JOSEError` ("Expected 200 OK …"); unreachable key set → 500 + logged `ECONNREFUSED` | `test-slow.log`; red: § E (the `instanceof JOSEError` bug), § F |
| The contract test passes with exactly `GET /v0/hello` excepted, and fails without the exception | `test-slow.log`; red: § R |
| The `/v0` suite (local HTTP server, refused connections) is stable | `repeat-runs.log` (5 × 24 passed) |
| Real API on port 5201: `/v0/hello` 401 without a token; 500 with a well-formed token while the key set URL is unreachable, with the cause logged; `/v0/nowhere` 401; `/notes` 200; `/nowhere` 404 | `manual-run-curl.log`, `manual-run-api.log` |
| `OIDC_ISSUER=not-a-url` stops the API at startup with "OIDC_ISSUER must be a URL." | `manual-run-bad-issuer.log` |
| `pnpm code-check` exits 0 with no diagnostics | `code-check.log` |

## Error classification (plan step 5 and Deviations)

`createJwtVerifier` returns `undefined` only for an explicit list of `jose` 6.3.1 classes, read from
`node_modules/jose/dist/webapi/util/errors.js` and the throw sites in `lib/jws_verify.js`,
`lib/validate.js`, `jwks/local.js` and `jwks/remote.js`. Anything else throws, so `onError` logs it and
answers 500.

Token errors (401):

- `JWSInvalid`: not a compact JWS, or a header, payload or signature that does not decode.
- `JWTInvalid`: the payload is not a JWT claims set.
- `JOSEAlgNotAllowed`: `alg` is not RS256 (`none` included). It is checked before any key lookup.
- `JOSENotSupported`: an unrecognised `crit` header parameter (`validateCrit`). The key set could in
  principle raise it too, but with `algorithms: ["RS256"]` the only keys `jose` imports are RSA keys
  with alg RS256, which it always supports. Counting it as a key-set failure would let anyone cause a
  logged 500 with one crafted header.
- `JWSSignatureVerificationFailed`: signed by a key the issuer does not publish.
- `JWKSNoMatchingKey`: a `kid` the key set does not hold. The remote set has already refetched once
  (subject to its 30 s cooldown), so the token really is not from this issuer.
- `JWKSMultipleMatchingKeys`: the token has no `kid` and several keys could match. It is the token
  that is missing the `kid` (Keycloak always sets one), so 401.
- `JWTExpired`: past `exp`.
- `JWTClaimValidationFailed`: wrong `iss` or `aud`, missing `exp` (now required), `nbf` in the future,
  or a malformed claim.

Thrown (500 and logged):

- `JWKSTimeout`: the key set did not answer in time.
- `JOSEError` itself: "Expected 200 OK from the JSON Web Key Set HTTP response" (non-200) and "Failed
  to parse the JSON Web Key Set HTTP response as JSON". This is why `instanceof JOSEError` is not used.
- `JWKSInvalid`: the key set is malformed or holds a private key.
- `JWKInvalid`, `JWEInvalid`, `JWEDecryptionFailed`: key or JWE problems. The last two cannot happen
  in `jwtVerify`; they throw anyway, by default.
- `TypeError` and anything else: network failures (`fetch failed` / `ECONNREFUSED`), a too-small RSA
  key, bugs.

### The 500 tests

Both use the production `createJwtVerifier` over a real `createRemoteJWKSet`, as `main.ts` does:

- a local `node:http` server that answers 503: this is the case `instanceof JOSEError` would get
  wrong (red § E);
- a local port opened and then closed, so the connection is refused: the case of Keycloak being
  down. Port 1 was tried first but `fetch` refuses it as a "bad port" before connecting, which is not
  what a down issuer looks like.

A key-set function that throws was not used: it would skip `jose`'s own fetch and wrapping, which
is what the classification has to handle.

## Deviations from the plan

- **`exp` is required** (`requiredClaims: ["exp"]`). `jose` checks `exp` only when it is present, so a
  token without one would never expire. Keycloak always sets it. Tested ("a token that never
  expires"), red in § X.
- **An empty `sub`, or one that is not text, counts as no `sub`** (plan: "a token without a `sub` is
  not valid"; the non-text case is review nit 2).
- **The Bearer scheme is matched case-insensitively, with one or more spaces** (review nit 1,
  RFC 9110 §11.1): `/^Bearer +(?<token>\S+)$/iu`.
- **More tests than plan step 8 lists**: Bearer with no token, the scheme's case and spacing, a
  non-text `sub`, an `aud` array, `/v0` and
  `/v0/hello/deeper` as unknown paths, both a 503 and an unreachable key set.
- **The contract-test exception is a named set, `unusedOnPurpose`**, holding only
  `"GET /v0/hello"`, with the comment the plan asks for. `/v0/*` is not excluded.
- **`refuseEveryToken` lives in `test/tokens.ts`** and is shared by `api.test.ts` and `notes.ts`.

## Unverified

- Behaviour against a real Keycloak token (200 with alice's `sub`, Keycloak's actual `aud` and `iss`):
  left to the orchestrator's end-to-end check, see `HANDOFF.md`.
- `JWKSTimeout` (a key set that hangs): classified as thrown by reading `jose`'s source; not tested.
- The `JOSENotSupported`, `JWKSNoMatchingKey`, `JWKSMultipleMatchingKeys`, `JWTInvalid` and
  `JOSEAlgNotAllowed` branches have no dedicated test. Their classification comes from reading
  `jose`'s source.
- The red checks in `red-tests.md` for bugs A, A2, A3, A4, B, C, D, E, G, M, N and R ran before
  `requiredClaims: ["exp"]` was added and before the unreachable-key-set test was tightened. Those
  edits do not touch the lines those bugs change, and F and X were rerun afterwards.
