# Hand-off notes from keycloak-dev

## For api-v0-auth and the orchestrator's end-to-end check (plan step 10)

- Real access tokens from `nanite-dev` carry `aud` as a **string**, `"nanite-api"`, not an array
  (the user has no client roles, so Keycloak adds no `account` audience). `jose`'s `audience` option
  accepts both; tests that only sign array audiences would miss this shape.
- Payload seen: `{"iss":"http://localhost:8180/realms/nanite","aud":"nanite-api","sub":"<uuid>","azp":"nanite-dev","preferred_username":"alice"}`,
  header `alg` `RS256`. `sub` is present (Keycloak 26 adds it through the default `basic` scope).
- `sub` changes every time the container is recreated (the realm JSON pins no user id), so tests
  must not hard-code it.
- Start Keycloak with `docker compose -f services/api/compose.yaml up -d --wait keycloak`; get a
  token with the curl in the `compose.yaml` comment, or run
  `.verification/feat-api-v0-auth/keycloak-dev/check-token.sh`.
