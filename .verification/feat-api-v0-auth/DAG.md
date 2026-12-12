# DAG: an authenticated `/v0` router backed by Keycloak

Plan: `.scratch/keycloak/PLAN.md`. Feature branch: `feat/api-v0-auth`.

## Nodes

| id              | plan section                    | builds                                                                                                                                                                                                                                                                                                                                                                                                                       | touches                                                                                                                                                                                                                                                                                                                                                         | observable result                                                                                                                                                                                                                                                                                                                                                       | depends on |
| --------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `keycloak-dev`  | Steps 1, 2; step 11 (docs)      | The `keycloak` service in compose (image `quay.io/keycloak/keycloak:26.8.2`, port 8180, import, healthcheck); the realm `nanite` with user `alice` and the public `nanite-dev` client with direct access grants and the `nanite-api` audience mapper; comments in `compose.yaml` saying how to start Keycloak, reload the realm and get a token                                                                                   | `services/api/compose.yaml`, `services/api/keycloak/nanite-realm.json`                                                                                                                                                                                                                                                                                          | `docker compose -f services/api/compose.yaml up -d --wait` turns healthy; the password grant for `alice` on `nanite-dev` returns an access token whose payload has `iss: http://localhost:8180/realms/nanite`, `aud` containing `nanite-api`, and a `sub`; a wrong password is refused                                                                                    | none       |
| `api-v0-auth`   | Steps 3–9; step 11 (fmt, check) | `jose` in the catalog and the service; `OIDC_ISSUER` / `OIDC_AUDIENCE` config; `createJwtVerifier` with `VerifyToken` and `User`; `authedRoutes`; `v0Routes` with `GET /hello`; the wiring in `api.ts`, `main.ts`, `index.ts`; the token helper and `/v0` tests; existing tests' `createApi` calls; the contract test's `createApi` calls and its one commented `GET /v0/hello` exception                                       | `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `services/api/package.json`, `services/api/src/{config,api,main}.ts`, `services/api/src/auth/{verifyToken,authedRoutes}.ts`, `services/api/src/v0/routes.ts`, `services/api/index.ts`, `services/api/test/{tokens.ts,v0.test.ts,api.test.ts,notes.ts}`, `packages/adapters/http/httpNotesRepository.contract.test.ts` | `pnpm test:slow` passes with the `/v0` tests (200 with `userId`, each 401 case, 401/404 for unknown paths, 500 + log for a key set that cannot be fetched) and the contract test; the real API on its own port answers `/v0/hello` 401 without a token, 500 with a logged cause for a well-formed token while Keycloak is unreachable, and `/notes` 200 as before | none       |

## Edges

None. The two nodes share no file, and neither imports, renders or needs the other's behaviour for
its own observable result:

- `keycloak-dev` is proven with curl against Keycloak alone; it needs no API code.
- `api-v0-auth` is proven with locally signed tokens (`createLocalJWKSet`) and an unreachable key
  set; it needs no running Keycloak.
- Only `api-v0-auth` changes dependencies (catalog, lockfile).

The end-to-end check against the real Keycloak (plan step 10) needs both, and is run by the
orchestrator on the feature branch after both merge (run-plan step 5), not as a node.

## Waves

1. `keycloak-dev`, `api-v0-auth` (in parallel).

## Shared runtime resources (not edges)

Both nodes may use the `nanite-api` compose project. Host ports 8180 (Keycloak) and 9999 (dev
database) are fixed. `keycloak-dev` starts only `keycloak`; `api-v0-auth` starts only `database`.
Neither runs `docker compose down` or `--remove-orphans`.
