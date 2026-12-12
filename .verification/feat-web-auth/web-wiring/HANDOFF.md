# Hand-off notes from web-wiring

## For the orchestrator / whole-change verification

- **Risk note result:** Back right after signing in re-enters `/auth/callback` through Keycloak's
  auth URL and the SSO cookie; the callback fails on the used state, the restore puts alice back,
  and the tab lands on **Home**, signed in, with no error shown. See SUMMARY "Risk note".
- The in-flight PKCE request is in localStorage (oidc-client-ts's default `stateStore`); ADR 0003
  says so and suggests moving it to sessionStorage next time `createOidcManager` is touched.

## For the first `/v0` adapter

- `SessionStore` (`apps/web/src/state/sessionStoreContext.ts`) has no token access; per the plan,
  add `accessToken()` on the OIDC adapter, not on the domain port.
