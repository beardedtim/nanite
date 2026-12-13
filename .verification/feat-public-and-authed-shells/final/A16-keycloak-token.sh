#!/usr/bin/env bash
# A16: a real Keycloak access token for the test user alice carries her name to the API.
# Needs: docker compose -f services/api/compose.yaml up -d --wait, and pnpm dev:api.
set -euo pipefail
TOKEN=$(curl -s -d grant_type=password -d client_id=nanite-dev -d username=alice -d password=alice \
  http://localhost:8180/realms/nanite/protocol/openid-connect/token | jq -r .access_token)
echo "GET /v0/manifest with alice's token:"
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:8787/v0/manifest; echo
echo "Through the web dev proxy (needs pnpm dev):"
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:5173/api/v0/manifest; echo
echo "Without a token, through the proxy:"
curl -s -w ' %{http_code}' http://localhost:5173/api/v0/manifest; echo
