# Review 1: oidc-adapter

VERDICT: APPROVE

Compared with the worktree's own base (`git diff HEAD` plus untracked files at `1b6bece`).
`feat/web-auth` has moved on with account-feature since then. That merge touches only
`packages/features/**` and its own `.verification` folder, so it does not overlap this node's
files.

## Findings

### nit

1. `packages/adapters/oidc/oidcManager.ts:32`: no test pins the `userStore: new
   WebStorageStateStore({ store: sessionStorage })` setting. The library already defaults
   `userStore` to `window.sessionStorage` (`oidc-client-ts.js` 2514–2518). I deleted the line in a
   scratch copy and all 31 OIDC tests still passed. The red run "`sessionStorage` → `localStorage`"
   catches a wrong store but not a missing setting.
   **Failure scenario:** someone drops the line as redundant and a later library version changes the
   default. The session then moves to another store and no test fails.
   **Fix:** a short comment saying the setting is deliberate is enough. Behaviour is correct today.
   The other `createOidcManager` settings (redirect URIs, scope, silent renew) are, as SUMMARY
   says, left for web-wiring's real round trip.

No blockers and no should-fix findings.

## Checked and sound

- **`biome.jsonc`.** I parsed the base and new configs and computed the effective
  `noRestrictedImports` set for each path, with the last matching override winning. Paths checked:
  `apps/web/src`, `apps/web/vitest.config.ts`, components, widgets, features, `use-cases/**`,
  `use-cases/index.ts`, `adapters/oidc/**`, `adapters/index.ts`, an adapters `*.contract.test.ts`,
  `adapters/http/test/**`, `adapters/vitest.config.ts`, `services/api/{src,test}` and a
  hypothetical `packages/lib`.
  - **No restriction was dropped for any path.** The only change is `oidc-client-ts` and
    `oidc-client-ts/**`, added everywhere except adapters and services.
  - **The split overrides keep everything.** The new use-cases override is the old shared one plus
    the OIDC ban, and the adapters override is the old one unchanged except for `includes`
    (checked by diff). The later contract-test override was untouched and does not bring the ban
    back.
  - **The plant script.** I re-ran it in a scratch copy: `all cases OK`. A case counts as refused
    only when the output names `noRestrictedImports` and the OIDC message. That keeps the
    `noUndeclaredDependencies` hit in use-cases from passing as a refusal. The "accepted" cases are
    not vacuous: the `react` and `hono` plants in the same adapters folders are refused, so Biome
    does lint those files.
- **`createOidcIdentity`.**
  - **StrictMode cache:** keyed by URL, it shares one promise for success and for failure, and a
    new URL is handled afresh. It lives inside the identity, and HANDOFF tells web-wiring to build
    the identity once at module scope.
  - **`endSession`:** `try { signoutRedirect } finally { removeUser }` rejects after removing,
    which meets identity-domain's "clear before reject".
  - **`storedUser` expiry:** `expired === true` counts as no User, and `undefined` (a token that
    never expires) reads the User. The reason given is backed by `AccessTokenEvents.load` (506–527),
    which cancels the expiring timer when the token is already past expiry.
  - **`returnTo`:** returned raw, falling back to `/` when the state is not a string, as the port
    contract allows.
  - **`toSignedInUser`:** a zod `looseObject` with `sub: z.string().min(1)`. A missing, empty or
    non-string `preferred_username` is caught as `undefined`, and the name falls back to `sub`.
  - **Types:** `OidcManager` is structural, and tsc checks that `UserManager` fits it through
    `createOidcManager`'s return type.
- **Answers (a)–(d)**, checked against `dist/esm/oidc-client-ts.js`:
  - **(a)** `_signoutStart` calls `removeUser()` at 3426, before `createSignoutRequest` at 3428,
    whose `getEndSessionEndpoint` fetches discovery at 2109.
  - **(b)** `getMetadata` (867–882) returns `_metadata` once it is cached.
  - **(c)** `RedirectNavigator.navigate` (2685–2712) resolves on `pageshow` and has no `pagehide`
    handler.
  - **(d)** "No state in response" is at 1972, "No matching state found in storage" at 1977, and
    `ErrorResponse` at 1428–1430.
  - I re-ran `library-probe.mjs` (manual step 3): `all probes OK`.
- **Tests.**
  - There is no `vi.mock`, `vi.spyOn` or `vi.fn` under `oidc/`. The fake is a hand-written
    `OidcManager`.
  - **`oidcManager.test.ts` makes no network calls.** The constructor's `startSilentRenew` only
    calls `getUser`, which reads storage and arms timers: the expiring timer is due in 240 s, and an
    expired token cancels it. Nothing fetches discovery.
  - **It does not leak storage.** `afterEach` removes the key from both storages, and two shuffled
    runs passed 31/31.
  - **Red runs, three reproduced in a scratch copy:**
    - dropping the expiry check: 2 failed (the fake and the real manager);
    - `if (true)` in the cache: 3 failed;
    - deleting `removeUser` from `finally`: 1 failed.

    All three match `red-tests.md`.
- **Dependencies.**
  - The catalog has `oidc-client-ts: 3.5.0` under `# OIDC client (adapters only)`.
  - `@nanite/adapters` lists it as `catalog:`.
  - The lockfile adds only `oidc-client-ts@3.5.0` and `jwt-decode@4.0.0`.
  - In a fresh scratch copy, `pnpm install --frozen-lockfile --offline` exited 0 with "Lockfile is
    up to date".
- **Docs and layers.**
  - The ARCHITECTURE.md Enforcement bullet was added.
  - Adapters import `use-cases` as types only, plus zod and `oidc-client-ts`.
  - `toSignedInUser` stays private, and the package entry exports only the two factories and their
    types.
- **MANUAL_TEST_STEPS.md:** each step is one runnable command whose Expect matches what I saw: step
  1 gave 11 files and 114 tests, and steps 2, 3 and 5 also matched.
- **HANDOFF.md:** gives web-wiring everything it needs: the wiring snippet, "build once at module
  scope", the port behaviour, (a)–(d) with the reload-first order for manual step 7 (plan deviation
  4 confirmed), and the storage keys.
- **SUMMARY.md:** its claims match the evidence files.
- **`timeout 300 pnpm code-check` in the worktree:** exit 0, with no diagnostics. Tests passed:
  - adapters 114 (11 files);
  - use-cases;
  - components 34;
  - widgets 39;
  - features 60;
  - app-web 33.
- The scratch copy was deleted, and the worktree's `git status` is unchanged.
