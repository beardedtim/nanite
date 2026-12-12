# Red tests: keycloak-web-client

The test for this node is `check-web-client.sh`, run against the real Keycloak. For each setting of
the `nanite-web` client, the realm JSON was rewritten from a backup with one `jq` change, Keycloak
recreated (`up -d --force-recreate --wait keycloak`, `up exit=0` each time), the script run, then the
backup copied back and confirmed with `cmp` (`restored-identical` at the end of each log). Keycloak
was recreated once more from the restored file before the final green run (`check-web-client.log`).

| # | Behaviour | Bug (`services/api/keycloak/nanite-realm.json`, `.clients[1]`) | Went red (log) |
| --- | --- | --- | --- |
| 1 | PKCE S256 is required | `attributes \|= del(."pkce.code.challenge.method")` | `red1.log`: `FAIL a missing code_challenge is refused`, `FAIL a plain code_challenge is refused` (both got the login page instead of a redirect with an error); `2 FAILED`, `exit=1` |
| 2 | No password grant | `directAccessGrantsEnabled = true` | `red2.log`: `FAIL the password grant on nanite-web is refused …: HTTP 200 {"access_token":…`; `1 FAILED` (tokens cut in the log) |
| 3 | Exact redirect URI | `redirectUris = ["*"]` | `red3.log`: `FAIL a wrong redirect URI is refused …: 200`; `1 FAILED` |
| 4 | Post-logout redirect URI | `attributes \|= del(."post.logout.redirect.uris")` | `red4.log`: `FAIL logout redirects to the registered http://localhost:5173/` (no redirect); `1 FAILED` |
| 5 | `nanite-api` audience mapper | `del(.protocolMappers)` | `red5.log`: `FAIL the nanite-web access token has aud nanite-api …` (payload has no `aud`); `1 FAILED` |
| 6 | Web origin (CORS) | `webOrigins = []` | `red6.log`: `FAIL the code with the right code_verifier gives an access token: {"error":"Invalid origin"}`, `FAIL the token endpoint allows CORS …`; `3 FAILED` |
| 7 | No implicit flow | `implicitFlowEnabled = true` | `red7.log`: `FAIL the implicit flow is refused` (got the login page); `1 FAILED` |
| 8 | Authorization Code flow on | `standardFlowEnabled = false` | `red8.log`: `FAIL S256 challenge + exact redirect URI gets the login page: HTTP 302`, and the sign-in checks; `6 FAILED` |

The `nanite-dev` check (alice's password grant) passed in every red run, so the new client does not
disturb it; it was made red in the earlier `keycloak-dev` node (`.verification/feat-api-v0-auth/keycloak-dev/red-tests.md`).
