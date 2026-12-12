# Manual test steps: local Keycloak with the `nanite` realm

Run every command from the repository root. Needs Docker, curl, jq and bash.

## Setup

Nothing to install. Port 8180 must be free. These steps start only the `keycloak` service of the
`nanite-api` compose project; they never touch the `database` service.

## Steps

1. `docker compose -f services/api/compose.yaml up -d --wait keycloak; echo "exit=$?"`
   **Expect:** within about 30 seconds the last lines are `Container nanite-api-keycloak-1 Healthy`
   and `exit=0`. (recording: `up-wait.log`)

2. `docker inspect --format '{{.State.Health.Status}}' nanite-api-keycloak-1`
   **Expect:** `healthy`. (recording: `health.log`)

3. `bash .verification/feat-api-v0-auth/keycloak-dev/check-token.sh; echo "exit=$?"`
   **Expect:** five `PASS` lines, then `ALL PASS` and `exit=0`. The `payload:` line shows
   `"iss":"http://localhost:8180/realms/nanite"`, `"aud":"nanite-api"`, a UUID `sub`,
   `"azp":"nanite-dev"` and `"preferred_username":"alice"`. The `wrong password:` line shows
   `HTTP 400 {"error":"invalid_grant","error_description":"Invalid user credentials"}`.
   (recording: `check-token.log`)

4. The same by hand, as the comments in `compose.yaml` describe:

   ```sh
   curl -s -d grant_type=password -d client_id=nanite-dev -d username=alice -d password=alice \
     http://localhost:8180/realms/nanite/protocol/openid-connect/token | jq -r .access_token \
     | cut -d. -f2 | tr '_-' '/+' | { read s; while [ $(( ${#s} % 4 )) -ne 0 ]; do s="$s="; done; echo "$s"; } \
     | base64 -d | jq '{iss, aud, sub}'
   ```

   **Expect:** `"iss": "http://localhost:8180/realms/nanite"`, `"aud": "nanite-api"`, and a
   non-empty `"sub"`.

5. `curl -s -w ' %{http_code}\n' -d grant_type=password -d client_id=nanite-dev -d username=alice -d password=wrong http://localhost:8180/realms/nanite/protocol/openid-connect/token`
   **Expect:** `{"error":"invalid_grant","error_description":"Invalid user credentials"} 400`, and no
   `access_token`.

6. Reload check: `docker compose -f services/api/compose.yaml up -d --force-recreate --wait keycloak; echo "exit=$?"`, then rerun step 3.
   **Expect:** `exit=0`, then `ALL PASS` again (the recreated container imports the JSON afresh).

7. Clean up: `docker compose -f services/api/compose.yaml stop keycloak && docker compose -f services/api/compose.yaml rm -f keycloak`
   **Expect:** `Container nanite-api-keycloak-1 Stopped` and `Removed`. Do not run
   `docker compose down`: it would also remove the shared `database` service.

## Not covered

- The API verifying these tokens (plan step 10): run by the orchestrator after both nodes merge.
- The admin-console export recipe in `compose.yaml` was run once by the implementer (see
  `SUMMARY.md`); these steps do not repeat it, because it overwrites `nanite-realm.json`.
