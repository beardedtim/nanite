# Red tests: keycloak-dev

The "tests" for this node are `check-token.sh` (token claims, wrong password) and the compose
healthcheck behind `up --wait`. Each behaviour was broken once, the container recreated with
`docker compose -f services/api/compose.yaml up -d --force-recreate --wait keycloak`, the check run,
and the file restored from a copy taken before the break and confirmed with `cmp` (`restored-identical`).

The realm breaks were made with `jq` from the pre-`pnpm fmt` realm file. `pnpm fmt` later only
rewrapped the `credentials` line (same JSON); the final green run (`check-token.log`) uses the
formatted file.

## 1. Audience mapper (`aud` contains `nanite-api`)

- Bug: `services/api/keycloak/nanite-realm.json`, `jq 'del(.clients[0].protocolMappers)'`.
- Red (`red1.log`):
  ```
  payload: {"iss":"http://localhost:8180/realms/nanite","aud":null,...}
  FAIL aud contains nanite-api: aud=null
  1 FAILED
  exit=1
  ```
- Restore: copy back, `cmp` printed `restored-identical`.

## 2. User profile (password grant works for alice)

- Bug: `jq '.users[0] |= del(.email, .firstName, .lastName, .emailVerified)'`.
- Red (`red2a.log`):
  ```
  FAIL alice gets an access token: {"error":"invalid_grant","error_description":"Account is not fully set up"}
  4 FAILED
  exit=1
  ```
  This confirms the plan's claim that the profile fields are needed.
- Extra probe, not a red: dropping only `emailVerified` still passes (`red2b.log`, `ALL PASS`).
  In this realm email verification is not a required action, so `emailVerified: true` is kept only
  as the plan asks, and as a guard if verification is switched on.
- Restore: `cmp` printed `restored-identical`.

## 3. Healthcheck (`up --wait` waits for real readiness)

- Bug: `services/api/compose.yaml`, healthcheck path `GET /health/ready` changed to `GET /health/nope`.
- Red (`red3.log`), run with `--wait-timeout 45`:
  ```
  application not healthy after 45s
  up exit=1
  {"Status":"starting","FailingStreak":22,"last":1}
  ```
  The probe exits 1 on a non-200 answer, so the container never turns healthy.
- Restore: `cmp` printed `restored-identical`.

## 4. Issuer pinned by `KC_HOSTNAME`

- Bug: `services/api/compose.yaml`, `KC_HOSTNAME: http://localhost:8180` changed to
  `http://127.0.0.1:8180`.
- Red (`red4.log`):
  ```
  FAIL iss is http://localhost:8180/realms/nanite: http://127.0.0.1:8180/realms/nanite
  1 FAILED
  exit=1
  ```
- Restore: `cmp` printed `restored-identical`.

## 5. Wrong password refused

- Bug: realm file, `jq '.users[0].credentials[0].value = "wrong"'` (so the "wrong" password is
  alice's real one).
- Red (`red5.log`, lines cut to 200 characters):
  ```
  wrong password: HTTP 200 {"access_token":"eyJhbGciOi...
  FAIL a wrong password is refused (400 invalid_grant, no token): HTTP 200 ...
  5 FAILED
  exit=1
  ```
- Restore: `cmp` printed `restored-identical`.
