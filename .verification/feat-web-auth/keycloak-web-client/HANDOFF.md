# Hand-off notes from keycloak-web-client

## For web-wiring

- Keycloak is left running with this worktree's `services/api/keycloak/` mounted. After the merge,
  recreate it from the checkout you work in (`docker compose -f services/api/compose.yaml up -d --force-recreate --wait keycloak`).
- Errors from the auth endpoint come back **on the callback URL** as `?error=…&error_description=…&state=…&iss=…`
  (no `code`), e.g. a missing challenge. The implicit-flow refusal uses the fragment (`#error=…`).
  `/auth/callback` should show such a failure as `sessionFailed`, not hang.
- A wrong `redirect_uri` never comes back to the app: Keycloak shows its own error page.
- Tokens from `nanite-web` carry `aud: "nanite-api"` (a string) and `azp: "nanite-web"`; the `scope`
  is `openid email profile`, and `preferred_username` is `alice`.
- Keycloak's logout endpoint redirects straight to `http://localhost:5173/` for `client_id=nanite-web`
  even without a session; any other `post_logout_redirect_uri` gets a 400 error page.
