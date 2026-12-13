#!/usr/bin/env bash
# Shows the dev server's /api proxy forwarding to API_PROXY_TARGET with /api
# stripped. Run from the repo root (ports 5181 and 18787 must be free):
#   bash .verification/feat-public-and-authed-shells/web-shells/proxy-check.sh
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
VITE_PORT="${VITE_PORT:-5181}"
TARGET_PORT="${TARGET_PORT:-18787}"
logs="$(mktemp -d)"
cleanup() {
  [ -n "${VITE_PID:-}" ] && kill -- "-$VITE_PID" 2>/dev/null
  [ -n "${ECHO_PID:-}" ] && kill -- "-$ECHO_PID" 2>/dev/null
  rm -rf "$logs"
}
trap cleanup EXIT

setsid node "$here/echo-server.mjs" "$TARGET_PORT" > "$logs/echo.log" 2>&1 < /dev/null & ECHO_PID=$!
API_PROXY_TARGET="http://localhost:$TARGET_PORT" setsid pnpm --filter @nanite/app-web exec vite --port "$VITE_PORT" > "$logs/vite.log" 2>&1 < /dev/null & VITE_PID=$!
timeout 60 bash -c "until curl -s -o /dev/null http://localhost:$VITE_PORT/; do sleep 1; done"

echo "\$ curl -i -H 'Authorization: Bearer test-token' http://localhost:$VITE_PORT/api/v0/manifest"
curl -s -i -H 'Authorization: Bearer test-token' "http://localhost:$VITE_PORT/api/v0/manifest"
echo
echo "\$ curl -s -o /dev/null -w '%{http_code}' http://localhost:$VITE_PORT/notes   (the app itself, not proxied)"
curl -s -o /dev/null -w '%{http_code}\n' "http://localhost:$VITE_PORT/notes"
