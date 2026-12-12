# Hand-off: oidc-adapter

## For `web-wiring`

**Wiring.** `main.tsx`:

```ts
import { createOidcIdentity, createOidcManager } from "@nanite/adapters";

const identity = createOidcIdentity(
  createOidcManager({
    authority: "http://localhost:8180/realms/nanite",
    clientId: "nanite-web",
    origin: window.location.origin,
  }),
);
```

Apps may not import `oidc-client-ts` (Biome refuses it); everything goes through these two calls.
Build the identity **once**, outside React (module scope in `main.tsx`), not in a component or
effect: `handleSignInCallback`'s StrictMode cache lives in the identity, and the manager starts a
silent-renew timer when it is created. `createOidcIdentity` takes an optional second argument,
`{ currentUrl }` (defaults to `location.href`); the app does not need it.

**What the adapter does** (port contract as `identity-domain` described it):

- `storedUser()` returns `undefined` when nothing is stored **or when the stored access token has
  expired**. The library never renews a token that is already expired when the page loads (it
  cancels the "expiring" timer, `AccessTokenEvents.load`, `oidc-client-ts.js` lines 506–527), so such
  a session is dead; the header shows "Sign in". The expired entry stays in sessionStorage until the
  next sign-in overwrites it. While the page stays open, `automaticSilentRenew` renews the token 60 s
  before it expires (Keycloak's lifetime is 300 s), so this only bites after a renewal failed or the
  machine slept.
- `handleSignInCallback()` returns `{ user, returnTo }` with `returnTo` raw from `User.state` (`/` if
  the state is not a string); the use-cases apply `safeReturnTo`. Calls for the same URL share one
  promise, success or failure.
- `endSession()`: `signoutRedirect()`, then `removeUser()` in `finally`; rejects after removing.

**Answers about `oidc-client-ts` 3.5.0** (line numbers are in
`packages/adapters/node_modules/oidc-client-ts/dist/esm/oidc-client-ts.js`; each is run in
`library-probe.log`):

- **(b) Plan deviation 4 applies: reload before step 7's Sign out.** `MetadataService.getMetadata`
  (867–882) keeps the discovery document in memory for the life of the `UserManager`. The callback's
  code exchange reads the token endpoint through it (`exchangeCode`, 1144–1173), so after signing in,
  and with client-side navigation from `/auth/callback` to the return path, the cache is full. With
  Keycloak stopped, **Sign out** then removes the User and navigates the tab to the dead
  `http://localhost:8180/…/logout` URL (the browser's "can't reach this page"), instead of rejecting.
  Do manual step 7 in this order: **stop Keycloak, reload the app** (a new `UserManager`, empty
  cache), then **click Sign out**. `signoutRedirect` then rejects on the discovery fetch, the User is
  already removed, `signOut` yields `signedOut` and `signOutIncomplete`, and the header shows "Sign
  in" with no `oidc.user:` key in sessionStorage. Click promptly after the reload: a silent renewal
  (60 s before expiry) would also fail with Keycloak stopped, but cannot refill the cache.
- **(a) Removal comes before the discovery fetch.** `_signoutStart` (3412–3440) loads the User,
  calls `removeUser()` (3426) and only then `createSignoutRequest` (3428), whose
  `getEndSessionEndpoint()` (2109) fetches discovery. (Only `revokeTokensOnSignout`, off by default
  and not set here, would fetch first.) The adapter's `finally { removeUser() }` stays as the plan
  says; it covers failures before line 3426, such as an unreadable stored User.
- **(c) The redirect promise never rejects; it resolves on `pageshow`.** `RedirectNavigator`
  (2685–2712) resolves `navigate` on the next `pageshow` event and rejects only through `close()`,
  which runs only when building the request throws. `pagehide` does nothing. So:
  - Normal navigation to Keycloak: the promise never settles (the page unloads).
  - **Back from Keycloak's page with a bfcache restore**: `pageshow` fires, `signinRedirect`
    **resolves**, `redirectToSignIn` resolves, and `signIn` ends **with no further event**. The state
    stays `redirecting`, so the header shows the disabled "Signing in…" after Back, until a reload.
    (The serial-queue task does finish.) It never shows "Signing in didn't work".
  - The same for sign-out: Back from Keycloak's logout page with a bfcache restore resolves
    `endSession` (the User is already removed), `signOut` yields `signedOut`, and the header shows
    "Sign in", which is correct.
  - Without a bfcache restore (a normal reload on Back), the app starts fresh; the restore finds no
    User after a sign-in attempt, so the header shows "Sign in".
  Whether Chrome bfcaches the Vite dev page is for `web-wiring` to see; not checked here.
- **(d) Both failure callbacks reject, so `completeSignIn` yields `sessionFailed`.**
  `signinRedirectCallback` → `processSigninResponse` (1983) → `readSigninResponseState` (1968–1981)
  with `removeState = true`:
  - no `state` in the URL (a bare `/auth/callback`, or `?error=…` without state): rejects `No state
    in response` (1972);
  - a state not in storage (a reused or reloaded callback URL, including Back onto it): rejects `No
    matching state found in storage` (1977);
  - `?error=…&error_description=…&state=<known>` (Keycloak's errors): the state is removed from
    storage, then `_processSigninState` (1405–1433) throws an `ErrorResponse` whose message is the
    `error_description` (1428–1430); no User is stored.

**Storage, for the ADR and manual step 5.** The User is stored in **sessionStorage** under
`oidc.user:http://localhost:8180/realms/nanite:nanite-web` (prefix `oidc.`, 942; key
`user:<authority>:<client_id>`, 3522). The in-flight sign-in request (its PKCE `code_verifier`) goes
to the library's default `stateStore`, which is **localStorage** (1070–1075), as `oidc.<state id>`,
removed when the callback reads it and swept after 15 minutes otherwise (`clearStaleState`). The plan
sets only `userStore`; nothing here changes the state store.
