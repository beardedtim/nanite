#!/usr/bin/env bash
# Checks the running dev Keycloak (port 8180): alice's password grant on nanite-dev gives an access
# token for the API, and a wrong password is refused. Prints one PASS/FAIL line per check; exits 1 on
# any FAIL. Needs curl, jq and base64.
set -u
TOKEN_URL=http://localhost:8180/realms/nanite/protocol/openid-connect/token
failures=0
check() { # name, condition result (0 = pass), detail
  if [ "$2" -eq 0 ]; then echo "PASS $1"; else echo "FAIL $1: $3"; failures=$((failures + 1)); fi
}

response=$(curl -s -d grant_type=password -d client_id=nanite-dev -d username=alice -d password=alice "$TOKEN_URL")
token=$(jq -r '.access_token // empty' <<<"$response")
[ -n "$token" ]; check "alice gets an access token" $? "$response"

# The payload is base64url without padding; turn it into padded base64 first.
segment=$(cut -d. -f2 <<<"$token" | tr '_-' '/+')
while [ $(( ${#segment} % 4 )) -ne 0 ]; do segment="$segment="; done
payload=$(base64 -d <<<"$segment" 2>/dev/null)
echo "payload: $(jq -c '{iss, aud, sub, azp, preferred_username}' <<<"$payload" 2>/dev/null)"

[ "$(jq -r .iss <<<"$payload")" = "http://localhost:8180/realms/nanite" ]
check "iss is http://localhost:8180/realms/nanite" $? "$(jq -r .iss <<<"$payload")"
jq -e '.aud | if type == "array" then index("nanite-api") != null else . == "nanite-api" end' <<<"$payload" >/dev/null
check "aud contains nanite-api" $? "aud=$(jq -c .aud <<<"$payload")"
jq -e '.sub | type == "string" and length > 0' <<<"$payload" >/dev/null
check "sub is present" $? "sub=$(jq -c .sub <<<"$payload")"

wrong=$(curl -s -w '\n%{http_code}' -d grant_type=password -d client_id=nanite-dev -d username=alice -d password=wrong "$TOKEN_URL")
status=$(tail -n1 <<<"$wrong")
body=$(head -n -1 <<<"$wrong")
echo "wrong password: HTTP $status $body"
[ "$status" = 400 ] && [ "$(jq -r .error <<<"$body")" = invalid_grant ] && ! jq -e .access_token <<<"$body" >/dev/null
check "a wrong password is refused (400 invalid_grant, no token)" $? "HTTP $status $body"

[ "$failures" -eq 0 ] && echo "ALL PASS" || echo "$failures FAILED"
[ "$failures" -eq 0 ]
