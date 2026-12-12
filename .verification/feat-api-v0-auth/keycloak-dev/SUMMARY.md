# Summary: keycloak-dev

## Files changed

- `services/api/compose.yaml`: the `keycloak` service (image `quay.io/keycloak/keycloak:26.8.2`,
  `start-dev --import-realm`, host port 8180, `KC_HOSTNAME` pinning the issuer, the bash `/dev/tcp`
  healthcheck on management port 9000), and comments on starting it, reloading the realm, exporting
  admin-console changes and getting a token with curl. The file's header now mentions Keycloak.
- `services/api/keycloak/nanite-realm.json` (new): realm `nanite`; user `alice`/`alice` with email,
  first and last name, `emailVerified: true`; public client `nanite-dev` with direct access grants
  (standard flow off) and an `oidc-audience-mapper` adding `nanite-api` to access tokens only.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| `up -d --wait keycloak` returns 0 once healthy (about 15 to 21 s) | `up-wait.log` |
| The healthcheck reports `healthy` with exit 0 (bash and grep exist in the image; curl does not) | `health.log` |
| The healthcheck fails on a non-200 answer, so `--wait` really waits | `red3.log` |
| alice's password grant on `nanite-dev` returns a token with `iss` `http://localhost:8180/realms/nanite`, `aud` `nanite-api` and a `sub` | `check-token.log` |
| A wrong password is refused: HTTP 400 `invalid_grant`, no token | `check-token.log`, `red5.log` |
| Without email and names the grant fails with "Account is not fully set up" (plan's claim confirmed) | `red2a.log` |
| `emailVerified` alone is not needed in this realm (kept as the plan asks) | `red2b.log` |
| Without the mapper the token has no `aud` at all | `red1.log` |
| `KC_HOSTNAME` decides `iss` | `red4.log` |
| A restart logs "Realm 'nanite' already exists. Import skipped" and keeps admin changes; `--force-recreate` reloads the JSON | checked by hand: a user `bob` added via the admin API survived `start`, and was gone after `up -d --force-recreate --wait` |
| The export recipe in `compose.yaml` works and captures admin changes | run once by hand: the exported file listed users `alice,bob`; the realm file was then restored and `cmp`-checked |
| `pnpm test:slow` still passes (no TS changed): services/api 23/23, adapters 20/20, same as baseline | `test-slow.log`, `../00-baseline-slow.log` |
| Final `pnpm code-check` exit 0 | `code-check.log` |

## Deviations from the plan

- **Export recipe.** The plan says to "export it back to the JSON" without a command. `kc.sh export`
  cannot run inside the live container (H2 file lock: "The file is locked:
  /opt/keycloak/data/h2/keycloakdb.mv.db"), and `run --rm` alone would export a fresh container's
  database, without the admin changes. The comment therefore gives: stop, `docker compose cp` the
  `h2` folder out, `run --rm` the export against that copy, `start`. Tested once (see above).
  `--users realm_file` is refused when exporting to a file, so it uses `--users same_file`.
- **Wrong password status.** Keycloak answers 400 `invalid_grant` (the OAuth 2.0 token endpoint's
  status), not 401. The checks expect 400.
- **Healthcheck comment** moved from the plan's YAML into the compose comment above `test`, with the
  "200, not UP" reason. Healthcheck command itself is the plan's, unchanged.
- **`standardFlowEnabled: false`** on `nanite-dev`: the client is for curl only, so no browser flow.

## Unverified

- The export recipe relies on the container's `keycloak` user (uid 1000) being able to write into
  `services/api/keycloak`; here the host user is uid 1000. On a host where the checkout belongs to
  another uid the export may fail with a permission error.
- Startup time on slower machines (seen: 15 to 21 s here, `retries: 60` at `2s` allows about 120 s).
