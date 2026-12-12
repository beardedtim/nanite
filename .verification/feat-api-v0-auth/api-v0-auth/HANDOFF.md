# Hand-off notes from `api-v0-auth`

## For the orchestrator's end-to-end check against real Keycloak (plan step 10, after both nodes merge)

- **Env vars.** With the defaults the API needs none: `OIDC_ISSUER` defaults to
  `http://localhost:8180/realms/nanite` and `OIDC_AUDIENCE` to `nanite-api`. On your own port, run
  `cd services/api && PORT=<port> pnpm start` (or `pnpm dev:api` for 8787).
- **Key set URL.** The API fetches `${OIDC_ISSUER}/protocol/openid-connect/certs` on the first `/v0`
  request with a well-formed token, and caches it (`jose`'s `createRemoteJWKSet`). Start the API
  before or after Keycloak: it does not fetch at startup.
- **`iss` must match exactly**: `http://localhost:8180/realms/nanite`, no trailing slash. If the token
  was fetched through another host name (`127.0.0.1:8180`), Keycloak's `KC_HOSTNAME` should still pin
  it; if not, `/v0/hello` answers 401 (`JWTClaimValidationFailed`, not logged).
- **`aud` may be an array.** Keycloak often sends `aud: ["nanite-api", "account"]`. That is accepted
  as long as `nanite-api` is in it (tested: "accepts a token whose aud lists the API among others").
  A token whose `aud` is only `account` (no audience mapper) answers 401.
- **Tokens must carry `exp` and `sub`, signed RS256.** Keycloak's access tokens do by default. A
  realm whose default signature algorithm is not RS256 would answer 401 (`JOSEAlgNotAllowed`).
- **Expected results**: `/v0/hello` without a token 401; with alice's token 200
  `{"message":"Hello, world!","userId":"<alice's sub>"}`; `/notes` 200. If Keycloak is not up yet,
  `/v0/hello` with a token answers 500 and the API logs `Request failed: TypeError: fetch failed …
  ECONNREFUSED 127.0.0.1:8180` (or `::1`); retry once Keycloak is healthy (`jose` refetches on the
  next request after a failure).
- **Unknown `kid`.** If Keycloak's keys change (container recreated) while the API runs, `jose`
  refetches the key set on an unknown `kid`, at most once every 30 seconds. Until then such a token
  answers 401.
