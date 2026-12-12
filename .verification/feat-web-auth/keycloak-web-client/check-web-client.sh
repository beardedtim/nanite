#!/usr/bin/env bash
# Checks the `nanite-web` client in the running dev Keycloak (port 8180), and that `nanite-dev` still
# works. Prints one PASS/FAIL line per check; exits 1 on any FAIL. Needs curl, jq, openssl, base64.
set -u
OIDC=http://localhost:8180/realms/nanite/protocol/openid-connect
REDIRECT=http://localhost:5173/auth/callback
REDIRECT_Q=http%3A%2F%2Flocalhost%3A5173%2Fauth%2Fcallback
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
failures=0
check() { # name, condition result (0 = pass), detail
  if [ "$2" -eq 0 ]; then echo "PASS $1"; else echo "FAIL $1: $3"; failures=$((failures + 1)); fi
}
b64url() { base64 -w0 | tr '+/' '-_' | tr -d '='; }
payload_of() { # JWT -> JSON payload
  local s
  s=$(cut -d. -f2 <<<"$1" | tr '_-' '/+')
  while [ $(( ${#s} % 4 )) -ne 0 ]; do s="$s="; done
  base64 -d <<<"$s" 2>/dev/null
}
verifier=$(head -c 32 /dev/urandom | b64url)
challenge=$(printf %s "$verifier" | openssl dgst -sha256 -binary | b64url)
auth_url() { # extra query string
  echo "$OIDC/auth?client_id=nanite-web&response_type=code&scope=openid&state=s1$1"
}

# 1. The auth endpoint shows the login page for an S256 challenge and the exact redirect URI.
status=$(curl -s -c "$work/jar" -o "$work/login.html" -w '%{http_code}' \
  "$(auth_url "&redirect_uri=$REDIRECT_Q&code_challenge=$challenge&code_challenge_method=S256")")
title=$(grep -o '<title>[^<]*' "$work/login.html" | sed 's/<title>//')
echo "good request: HTTP $status, title \"$title\""
[ "$status" = 200 ] && grep -q 'id="kc-form-login"' "$work/login.html"
check "S256 challenge + exact redirect URI gets the login page" $? "HTTP $status, title $title"

# 2. A wrong redirect URI is refused with Keycloak's own error page (no redirect).
body=$(curl -s -w '\n%{http_code} %{redirect_url}' \
  "$(auth_url "&redirect_uri=http%3A%2F%2Flocalhost%3A5174%2Fauth%2Fcallback&code_challenge=$challenge&code_challenge_method=S256")")
last=$(tail -n1 <<<"$body")
echo "wrong redirect URI (:5174): HTTP $last, $(grep -o 'Invalid parameter[^<]*' <<<"$body")"
[ "$last" = "400 " ] && grep -q 'Invalid parameter: redirect_uri' <<<"$body"
check "a wrong redirect URI is refused (400 Invalid parameter: redirect_uri)" $? "$last"

# 3. No code_challenge: Keycloak sends the error back to the callback, with no code.
location=$(curl -s -o /dev/null -w '%{redirect_url}' "$(auth_url "&redirect_uri=$REDIRECT_Q")")
echo "no code_challenge: -> $location"
[[ "$location" == "$REDIRECT?error=invalid_request&error_description=Missing+parameter%3A+code_challenge_method"* ]] && [[ "$location" != *"code="* ]]
check "a missing code_challenge is refused (invalid_request, no code)" $? "$location"

# 4. The plain method is refused: only S256 is allowed.
location=$(curl -s -o /dev/null -w '%{redirect_url}' \
  "$(auth_url "&redirect_uri=$REDIRECT_Q&code_challenge=$verifier&code_challenge_method=plain")")
echo "plain challenge: -> $location"
[[ "$location" == "$REDIRECT?error=invalid_request"* ]] && [[ "$location" != *"code="* ]]
check "a plain code_challenge is refused (invalid_request, no code)" $? "$location"

# 5. The implicit flow is refused.
location=$(curl -s -o /dev/null -w '%{redirect_url}' \
  "$OIDC/auth?client_id=nanite-web&response_type=token&scope=openid&state=s1&nonce=n&redirect_uri=$REDIRECT_Q")
echo "implicit flow: -> $location"
[[ "$location" == "$REDIRECT#error=unauthorized_client"* ]] && [[ "$location" != *"access_token="* ]]
check "the implicit flow is refused (unauthorized_client, no token)" $? "$location"

# 6. The password grant on nanite-web is refused.
body=$(curl -s -w '\n%{http_code}' -d grant_type=password -d client_id=nanite-web -d username=alice -d password=alice "$OIDC/token")
status=$(tail -n1 <<<"$body"); json=$(head -n -1 <<<"$body")
echo "password grant on nanite-web: HTTP $status $json"
[ "$status" = 400 ] && [ "$(jq -r .error <<<"$json")" = unauthorized_client ] && ! jq -e .access_token <<<"$json" >/dev/null
check "the password grant on nanite-web is refused (400 unauthorized_client, no token)" $? "HTTP $status $json"

# 7. Full round trip: sign in as alice on the login page from step 1, then exchange the code.
action=$(grep -o 'action="[^"]*"' "$work/login.html" | head -n1 | sed 's/^action="//; s/"$//; s/&amp;/\&/g')
location=$(curl -s -b "$work/jar" -c "$work/jar" -o /dev/null -w '%{redirect_url}' \
  --data-urlencode username=alice --data-urlencode password=alice --data-urlencode credentialId= "$action")
code=$(sed -n 's/.*[?&]code=\([^&]*\).*/\1/p' <<<"$location")
echo "after sign-in: -> ${location%%\?*}?…(code ${#code} chars)"
[[ "$location" == "$REDIRECT?"* ]] && [ -n "$code" ]
check "signing in as alice redirects to the exact callback with a code" $? "$location"

# 7a. The code with the wrong verifier is refused.
body=$(curl -s -w '\n%{http_code}' -d grant_type=authorization_code -d client_id=nanite-web \
  --data-urlencode "redirect_uri=$REDIRECT" -d "code=$code" -d "code_verifier=$(head -c 32 /dev/urandom | b64url)" "$OIDC/token")
status=$(tail -n1 <<<"$body"); json=$(head -n -1 <<<"$body")
echo "code with a wrong code_verifier: HTTP $status $json"
[ "$status" = 400 ] && [ "$(jq -r .error <<<"$json")" = invalid_grant ] && ! jq -e .access_token <<<"$json" >/dev/null
check "the code with a wrong code_verifier is refused (400 invalid_grant)" $? "HTTP $status $json"

# 7b. Keycloak burns a code on any exchange attempt, so sign in again (SSO cookie, no password) and
# exchange the new code with the right verifier, from the web app's origin.
location=$(curl -s -b "$work/jar" -o /dev/null -w '%{redirect_url}' \
  "$(auth_url "&redirect_uri=$REDIRECT_Q&code_challenge=$challenge&code_challenge_method=S256")")
code=$(sed -n 's/.*[?&]code=\([^&]*\).*/\1/p' <<<"$location")
headers=$(curl -s -D - -o "$work/token.json" -H 'Origin: http://localhost:5173' -d grant_type=authorization_code \
  -d client_id=nanite-web --data-urlencode "redirect_uri=$REDIRECT" -d "code=$code" -d "code_verifier=$verifier" "$OIDC/token")
token=$(jq -r '.access_token // empty' "$work/token.json")
[ -n "$token" ]
check "the code with the right code_verifier gives an access token" $? "$(cat "$work/token.json")"
grep -qi '^access-control-allow-origin: http://localhost:5173' <<<"$headers"
check "the token endpoint allows CORS from http://localhost:5173" $? "$(grep -i '^access-control' <<<"$headers")"
payload=$(payload_of "$token")
echo "nanite-web payload: $(jq -c '{iss, aud, azp, preferred_username, sub_present: (.sub != null)}' <<<"$payload" 2>/dev/null)"
jq -e '(.aud | if type == "array" then index("nanite-api") != null else . == "nanite-api" end) and .azp == "nanite-web" and .iss == "http://localhost:8180/realms/nanite"' <<<"$payload" >/dev/null
check "the nanite-web access token has aud nanite-api, azp nanite-web and the pinned iss" $? "$payload"

# 8. The post-logout redirect URI is accepted exactly; another one is refused.
location=$(curl -s -o /dev/null -w '%{redirect_url}' \
  "$OIDC/logout?client_id=nanite-web&post_logout_redirect_uri=http%3A%2F%2Flocalhost%3A5173%2F")
echo "logout to http://localhost:5173/: -> $location"
[ "$location" = "http://localhost:5173/" ]
check "logout redirects to the registered http://localhost:5173/" $? "$location"
body=$(curl -s -w '\n%{http_code}' "$OIDC/logout?client_id=nanite-web&post_logout_redirect_uri=http%3A%2F%2Fevil.example%2F")
echo "logout to http://evil.example/: HTTP $(tail -n1 <<<"$body"), $(grep -o 'Invalid redirect uri' <<<"$body" | head -n1)"
[ "$(tail -n1 <<<"$body")" = 400 ] && grep -q 'Invalid redirect uri' <<<"$body"
check "logout to another URI is refused (400 Invalid redirect uri)" $? "$(tail -n1 <<<"$body")"

# 9. nanite-dev still issues tokens through the password grant.
json=$(curl -s -d grant_type=password -d client_id=nanite-dev -d username=alice -d password=alice "$OIDC/token")
payload=$(payload_of "$(jq -r '.access_token // empty' <<<"$json")")
echo "nanite-dev payload: $(jq -c '{iss, aud, azp, preferred_username}' <<<"$payload" 2>/dev/null)"
jq -e '.aud == "nanite-api" or (.aud | type == "array" and index("nanite-api") != null)' <<<"$payload" >/dev/null && [ "$(jq -r .azp <<<"$payload")" = nanite-dev ]
check "nanite-dev still gives alice a token with aud nanite-api (password grant)" $? "$json"

[ "$failures" -eq 0 ] && echo "ALL PASS" || echo "$failures FAILED"
[ "$failures" -eq 0 ]
