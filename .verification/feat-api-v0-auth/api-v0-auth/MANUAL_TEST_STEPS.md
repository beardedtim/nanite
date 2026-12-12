# Manual test steps: an authenticated `/v0` router on the API (node `api-v0-auth`)

These steps run the real API on port **5201**. They need no Keycloak: the API is pointed at an issuer
on port 5209, where nothing listens, to show what `/v0` does when the key set cannot be fetched.
The check against a real Keycloak (plan step 10) is run by the orchestrator after both nodes merge;
see `HANDOFF.md`.

## Setup

Run every command from the worktree root, `/home/mothew/Projects/nanite/.worktrees/api-v0-auth`,
unless a step says otherwise.

```sh
pnpm install
docker compose -f services/api/compose.yaml up -d --wait database
curl -s -m 2 localhost:5209 || echo "5209 is free"   # must print "5209 is free"
```

Start the API in a second terminal and leave it running (it logs failures there):

```sh
cd services/api && PORT=5201 OIDC_ISSUER=http://127.0.0.1:5209/realms/nanite pnpm start
```

It prints `Listening on http://localhost:5201`.

Make a well-formed RS256 token (signed with a throwaway key, `iss` set to the issuer above):

```sh
cd services/api && TOKEN=$(node --input-type=module < ../../.verification/feat-api-v0-auth/api-v0-auth/make-token.mjs) && cd ../..
echo "$TOKEN" | cut -c1-20   # starts with eyJ
```

## Steps

1. `curl -i localhost:5201/v0/hello`
   **Expect:** `HTTP/1.1 401 Unauthorized` and the body `{"error":"Sign in to use the API."}`.
   Nothing new in the API's terminal. (recorded: `manual-run-curl.log`)

2. `curl -i -H "Authorization: Basic $TOKEN" localhost:5201/v0/hello`
   **Expect:** `401` and `{"error":"Sign in to use the API."}`: only the Bearer scheme is read.

3. `curl -i -H "Authorization: Bearer not.a.token" localhost:5201/v0/hello`
   **Expect:** `401` and `{"error":"Sign in to use the API."}`. Nothing logged: a malformed token is
   the client's mistake.

4. `curl -i -H "Authorization: Bearer $TOKEN" localhost:5201/v0/hello`
   **Expect:** `HTTP/1.1 500 Internal Server Error` and `{"error":"Something went wrong."}`. The API's
   terminal shows `Request failed: TypeError: fetch failed` with
   `[cause]: Error: connect ECONNREFUSED 127.0.0.1:5209`. (recorded: `manual-run-curl.log`,
   `manual-run-api.log`)

5. `curl -i -H "Authorization: bearer $TOKEN" localhost:5201/v0/hello`
   **Expect:** `500` and `{"error":"Something went wrong."}`, with a second `ECONNREFUSED` log line,
   just as in step 4: the lowercase scheme is read as Bearer (RFC 9110 §11.1), so the token reaches
   the key set check instead of a 401. (recorded: `manual-run-curl-2.log`, `manual-run-api-2.log`)

6. `curl -i localhost:5201/v0/nowhere`
   **Expect:** `401` and `{"error":"Sign in to use the API."}`: an unknown path under `/v0` gives
   nothing away without a token. (recorded: `manual-run-curl.log`)

7. `curl -i localhost:5201/notes`
   **Expect:** `HTTP/1.1 200 OK` and a JSON array (`[]` on a fresh dev database): notes stay public
   and need no token. (recorded: `manual-run-curl.log`)

8. `curl -i localhost:5201/nowhere`
   **Expect:** `404` and `{"error":"No such route."}`, as before this change.

9. Stop the API (Ctrl-C in its terminal), then:
   `cd services/api && PORT=5201 OIDC_ISSUER=not-a-url pnpm start; cd ../..`
   **Expect:** it exits at once with `The environment is not a valid config:` and
   `✖ OIDC_ISSUER must be a URL.`; nothing listens on 5201 afterwards (`curl -s -m 2 localhost:5201`
   fails).

10. `pnpm test:slow`
   **Expect:** exit 0. `services/api`: 5 files, 47 tests passed (`test/v0.test.ts` has the `/v0`
   cases: 200 with `userId`, the scheme read case-insensitively, each 401, the unknown paths, and the two 500 cases);
   `packages/adapters`: 20 tests passed, including "offers no route that no client adapter uses".
   (recorded: `test-slow.log`)

## Not covered

- A real Keycloak token (200 with alice's `sub`, an `aud` array from Keycloak): the orchestrator's
  end-to-end check after both nodes merge. See `HANDOFF.md`.
- A key set that times out (`JWKSTimeout`): it is thrown like any other key-set failure, but only the
  503 and the refused connection are tested.
