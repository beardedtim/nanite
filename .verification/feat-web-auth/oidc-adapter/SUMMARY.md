# Summary: oidc-adapter

(Saved by the orchestrator from the implementer's report: the harness refused the implementer's own
write of this file.)

## Files changed

- **New, in `packages/adapters/oidc/`:**
  - `toSignedInUser.ts`: a zod loose object. `sub` must be a non-empty string; the name falls back
    to `sub` when `preferred_username` is missing, empty or not a string. It throws when there is no
    usable `sub`.
  - `oidcIdentity.ts`: `OidcManager`, `OidcUser`, `OidcIdentityOptions` and
    `createOidcIdentity(manager, { currentUrl? })`.
  - `oidcManager.ts`: `createOidcManager({ authority, clientId, origin })` with exactly §3's
    settings, returned as an `OidcManager`.
  - Tests: `toSignedInUser.test.ts` (11), `oidcIdentity.test.ts` (17, hand-written manager),
    `oidcManager.test.ts` (3, real `UserManager`).
- **Changed:**
  - `pnpm-workspace.yaml`: `oidc-client-ts: 3.5.0` under `# OIDC client (adapters only)`.
  - `packages/adapters/package.json`: `oidc-client-ts` as `catalog:`.
  - `pnpm-lock.yaml`: adds `oidc-client-ts@3.5.0` and `jwt-decode@4.0.0`.
  - `packages/adapters/index.ts`: the new exports.
  - `biome.jsonc`: the ban in the `apps/**`+`packages/**`, components and widgets+features
    overrides; the use-cases/adapters override split, with the ban only in use-cases.
  - `.docs/ARCHITECTURE.md`: the Enforcement bullet.

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| adapters 8/83 → 11/114, all pass | `00-baseline-adapters.log`, `code-check.log` |
| other packages unchanged (195/34/39/60/33) | `code-check.log` |
| lockfile consistent | `frozen-lockfile.log` |
| no Node globals in browser code | `code-check.log` (check:types) |
| lint refuses and accepts as §6 says | `plant-oidc-imports.log` |
| every behaviour and ban went red once; files restored | `red-tests.md`, `red-runs.log` |
| (a)–(d) | source lines cited, and `library-probe.log` |
| OIDC suites pass 3× | `repeat-runs.log` |
| fmt then code-check exit 0, no diagnostics | `code-check.log` |

## Answers (a)–(d) on oidc-client-ts 3.5.0

Line numbers in `packages/adapters/node_modules/oidc-client-ts/dist/esm/oidc-client-ts.js`; each
also run against the real library on a fake Keycloak (`library-probe.mjs`, `library-probe.log`).

- **(a)** `_signoutStart` (3412–3440) calls `removeUser()` (3426) before `createSignoutRequest`
  (3428), which fetches discovery (2109). The `finally { removeUser() }` stays; it covers a failure
  before 3426.
- **(b)** `MetadataService.getMetadata` (867–882) caches discovery in memory for the life of the
  `UserManager`, and the callback's code exchange fills it (1173). After a sign-in, with Keycloak
  stopped, Sign out removes the User and navigates to the dead Keycloak. Plan deviation 4 applies:
  manual step 7 reloads first.
- **(c)** `RedirectNavigator` (2685–2712) ignores `pagehide` and resolves on `pageshow`. On Back
  from Keycloak with a bfcache restore, `signIn` ends with no further event and the header stays on
  the disabled "Signing in…" until a reload.
- **(d)** `?error=…` with a known state rejects with an `ErrorResponse` (1428–1430); a reused
  callback URL rejects with "No matching state found in storage" (1977); no state rejects with "No
  state in response" (1972).

## Decisions and deviations

1. An expired stored User counts as none (the library cancels renewal for an already-expired token
   on load, 506–527). The entry is not removed; the next sign-in overwrites it.
2. `createOidcIdentity(manager, { currentUrl? })` takes an optional second argument, defaulting to
   `location.href`, so tests can vary the URL. The app calls it with one argument.
3. The StrictMode cache keeps the last URL only and also caches a failed callback.
4. `returnTo` falls back to `/` when `User.state` is not a string.
5. `OidcManager` is a structural interface; `createOidcManager`'s return type makes tsc check that
   `UserManager` fits it.
6. `toSignedInUser` is not exported from the package.

No `packages/lib` case in the plant script: that package does not exist.

## Unverified

- `createOidcManager`'s settings against the real Keycloak (web-wiring's job).
- (c) in a real browser's bfcache (the navigator code ran with a fake `window`).
