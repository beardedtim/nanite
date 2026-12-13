# Manual test steps: an authenticated `/v0` router on the API, backed by Keycloak

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-api-v0-auth/evidence.tar.xz -C .verification/feat-api-v0-auth`.

Run every command from the repository root, on the `feat/api-v0-auth` branch. Needs Docker, curl,
jq and bash. Ports 8180 (Keycloak), 9999 (database) and 8787 (API) must be free.

The node-level steps, with more cases, are in `keycloak-dev/MANUAL_TEST_STEPS.md` and
`api-v0-auth/MANUAL_TEST_STEPS.md`. `e2e.sh` in this folder runs steps 1–12 in order and prints
each step's output (recording: `e2e.cast`, output: `e2e.log`).

## Setup

```sh
pnpm install
```

## Steps

1. `docker compose -f services/api/compose.yaml up -d --wait; echo "exit=$?"`
   **Expect:** `Container nanite-api-database-1 Healthy`, `Container nanite-api-keycloak-1 Healthy`,
   `exit=0` (Keycloak takes 10–30 s).

2. `bash .verification/feat-api-v0-auth/keycloak-dev/check-token.sh`
   **Expect:** five `PASS` lines and `ALL PASS`: alice gets a token with
   `iss` `http://localhost:8180/realms/nanite`, `aud` `"nanite-api"` and a `sub`; a wrong password is
   refused with `400 invalid_grant`.

3. In a second terminal, start the API and leave it running: `pnpm dev:api`
   **Expect:** `Listening on http://localhost:8787`.

4. Get alice's token:
   `TOKEN=$(curl -s -d grant_type=password -d client_id=nanite-dev -d username=alice -d password=alice http://localhost:8180/realms/nanite/protocol/openid-connect/token | jq -r .access_token)`
   **Expect:** `echo "$TOKEN" | cut -c1-3` prints `eyJ`.

5. `curl -i localhost:8787/v0/hello`
   **Expect:** `401` and `{"error":"Sign in to use the API."}`.

6. `curl -i -H "Authorization: Bearer $TOKEN" localhost:8787/v0/hello`
   **Expect:** `200` and `{"message":"Hello, world!","userId":"<sub>"}`, where `<sub>` is alice's
   ID: the same value as `echo "$TOKEN" | cut -d. -f2 | base64 -d 2>/dev/null | jq -r .sub` (pad
   with `=` if `base64` complains).

7. `curl -i -H "Authorization: bearer $TOKEN" localhost:8787/v0/hello`
   **Expect:** `200` with the same body: the scheme is read case-insensitively.

8. `curl -i -H "Authorization: Bearer ${TOKEN}x" localhost:8787/v0/hello`
   **Expect:** `401` and `{"error":"Sign in to use the API."}` (the signature no longer matches).
   The API's terminal logs nothing.

9. `curl -i localhost:8787/v0/nowhere`, then
   `curl -i -H "Authorization: Bearer $TOKEN" localhost:8787/v0/nowhere`
   **Expect:** `401` without the token; `404` and `{"error":"No such route."}` with it.

10. `curl -i localhost:8787/notes`, then `curl -i localhost:8787/nowhere`
    **Expect:** `200` with a JSON array (notes stay public); `404` `{"error":"No such route."}`.

11. Keycloak down: stop the API (Ctrl-C), run
    `docker compose -f services/api/compose.yaml stop keycloak`, start the API again
    (`pnpm dev:api`), then `curl -i -H "Authorization: Bearer $TOKEN" localhost:8787/v0/hello`
    **Expect:** `500` and `{"error":"Something went wrong."}`; the API's terminal shows
    `Request failed: TypeError: fetch failed` with `ECONNREFUSED` on port 8180.

12. Keycloak back: `docker compose -f services/api/compose.yaml start keycloak` and wait for
    `docker inspect --format '{{.State.Health.Status}}' nanite-api-keycloak-1` to print `healthy`.
    Then repeat step 6's `curl`, without restarting the API.
    **Expect:** `200` with alice's `userId`: the API fetches the key set again on its own.

13. Stop the API (Ctrl-C), then `pnpm test:slow`
    **Expect:** exit 0; `services/api` 47 tests passed, `packages/adapters` 20 passed (including
    "offers no route that no client adapter uses").

14. Clean up: `docker compose -f services/api/compose.yaml stop keycloak && docker compose -f services/api/compose.yaml rm -f keycloak`
    **Expect:** `Stopped` and `Removed`.

## Not covered

- The web app: it does not sign in and never calls the API (out of scope).
- A key set that times out (`JWKSTimeout`): classified from `jose`'s source as a 500, not run.
- Keycloak key rotation while the API runs (up to 30 s of 401s until `jose` refetches): reasoned
  from `jose`'s source, not run.
- The admin-console export recipe in `compose.yaml`: run once each by the `keycloak-dev` implementer
  and reviewer, not here (it overwrites the realm file).
