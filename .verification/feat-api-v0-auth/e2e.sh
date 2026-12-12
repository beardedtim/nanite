#!/usr/bin/env bash
# Runs MANUAL_TEST_STEPS.md steps 1–12 in order, from the repository root, and prints what each
# step shows. Starts the API itself (pnpm dev:api, port 8787) and stops it at the end. Leaves the
# database and Keycloak running; step 14 cleans up.
set -u
cd "$(git rev-parse --show-toplevel)"
COMPOSE="docker compose -f services/api/compose.yaml"
API_LOG=$(mktemp)
API=

start_api() {
  setsid pnpm dev:api >"$API_LOG" 2>&1 </dev/null &
  API=$!
  timeout 60 bash -c 'until curl -s -o /dev/null localhost:8787/notes; do sleep 1; done'
}
stop_api() {
  kill -- -"$API" 2>/dev/null
  timeout 30 bash -c "while kill -0 $API 2>/dev/null; do sleep 1; done"
}
show() { curl -s -i "$@" | grep -E '^HTTP|^\{|^\['; }

echo "== 1. compose up --wait"
$COMPOSE up -d --wait 2>&1 | grep -E 'Healthy|Error'
echo "exit=${PIPESTATUS[0]}"

echo "== 2. check-token.sh"
bash .verification/feat-api-v0-auth/keycloak-dev/check-token.sh

echo "== 3. pnpm dev:api"
start_api
grep 'Listening' "$API_LOG"

echo "== 4. alice's token"
TOKEN=$(curl -s -d grant_type=password -d client_id=nanite-dev -d username=alice -d password=alice \
  http://localhost:8180/realms/nanite/protocol/openid-connect/token | jq -r .access_token)
echo "$TOKEN" | cut -c1-3
segment=$(cut -d. -f2 <<<"$TOKEN" | tr '_-' '/+')
while [ $((${#segment} % 4)) -ne 0 ]; do segment="$segment="; done
echo "alice's sub: $(base64 -d <<<"$segment" | jq -r .sub)"

echo "== 5. no token"
show localhost:8787/v0/hello
echo "== 6. alice's token"
show -H "Authorization: Bearer $TOKEN" localhost:8787/v0/hello
echo "== 7. lowercase scheme"
show -H "Authorization: bearer $TOKEN" localhost:8787/v0/hello
echo "== 8. tampered token"
show -H "Authorization: Bearer ${TOKEN}x" localhost:8787/v0/hello
echo "== 9. unknown path under /v0, without then with the token"
show localhost:8787/v0/nowhere
show -H "Authorization: Bearer $TOKEN" localhost:8787/v0/nowhere
echo "== 10. /notes, then /nowhere"
show localhost:8787/notes
show localhost:8787/nowhere
echo "-- API log so far (expect no 'Request failed')"
grep -c 'Request failed' "$API_LOG"

echo "== 11. Keycloak down, API restarted"
stop_api
$COMPOSE stop keycloak 2>&1 | grep Stopped
start_api
show -H "Authorization: Bearer $TOKEN" localhost:8787/v0/hello
grep -E 'Request failed|ECONNREFUSED' "$API_LOG" | sort -u

echo "== 12. Keycloak back, same API"
$COMPOSE start keycloak 2>&1 | grep Started
timeout 120 bash -c 'until [ "$(docker inspect --format "{{.State.Health.Status}}" nanite-api-keycloak-1)" = healthy ]; do sleep 2; done'
docker inspect --format '{{.State.Health.Status}}' nanite-api-keycloak-1
show -H "Authorization: Bearer $TOKEN" localhost:8787/v0/hello

stop_api
rm -f "$API_LOG"
echo "== done"
