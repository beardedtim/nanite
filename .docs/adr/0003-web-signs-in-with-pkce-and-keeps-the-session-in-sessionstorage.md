# The web app signs in with Authorization Code + PKCE as a public client and keeps the Session in sessionStorage

The API accepts Keycloak access tokens, so the web app needs a **Session** of its own. A browser cannot keep a secret, so the app is the **public** Keycloak client `nanite-web`, and it signs in with the Authorization Code flow and PKCE (S256), through `oidc-client-ts` behind the `Identity` port (`@nanite/adapters`). Its redirect URI (`/auth/callback`) and post-logout URI are listed exactly, with no wildcards. The signed-in **User** (with their tokens) is stored in **sessionStorage**, under `oidc.user:<authority>:nanite-web`: it survives a reload of the tab and is gone when the tab closes. Access tokens are renewed through the refresh token while the page is open.

The sign-in request in flight (its PKCE `code_verifier` and the path to come back to) is kept where `oidc-client-ts` keeps it by default, in **localStorage** as `oidc.<state id>`. It is removed when the callback reads it, and swept after 15 minutes otherwise. Only the request lives there, never a token; it is worth moving to sessionStorage too (the manager's `stateStore`) when this is next touched.

## Considered Options

- **The password grant** (the app collects the password and posts it to Keycloak, as the `nanite-dev` client allows for scripts). Rejected: the app would handle passwords, and the grant is deprecated for browsers. `nanite-web` refuses it.
- **`keycloak-js`.** Rejected: it ties the app to Keycloak, where `oidc-client-ts` works with any OpenID Connect provider behind the same port.
- **A backend-for-frontend** holding the tokens behind an httpOnly cookie. Rejected for now: it is the safest place for tokens, but it needs a server the app does not have yet.
- **Memory only** for the Session. Rejected: every reload would sign the **User** out.
- **localStorage** for the Session. Rejected: it outlives the tab and gives a script injected into the page more to steal.

## Consequences

- A duplicated tab copies sessionStorage, so it starts with the same **Session**.
- A new tab starts signed out and shows **Sign in**; signing in there goes through Keycloak's SSO cookie without asking for the password again. **Sign out** ends that Keycloak session too.
- A **Session** that ends while the app is open (renewal fails, or the **User** signs out elsewhere) goes unnoticed until the next reload or the next action that needs it. A stored Session whose access token has already expired when the page loads is treated as no Session.
- **Sign out** always forgets the **User** in the app, even when Keycloak cannot be reached; Keycloak's own session then lives on until it expires.
