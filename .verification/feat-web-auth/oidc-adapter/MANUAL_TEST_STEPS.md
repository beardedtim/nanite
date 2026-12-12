# Manual test steps: the OIDC adapter and its lint rules (`oidc-adapter`)

This node has no UI. Every step is a command run from the root of the worktree
(`/home/mothew/Projects/nanite/.worktrees/oidc-adapter`, or the repo root once merged). No dev
server, Keycloak or Docker is needed.

## Setup

```sh
pnpm install --frozen-lockfile
# first run on this machine only:
pnpm --filter @nanite/app-web exec playwright install chromium
```

**Expect:** the install exits 0 without changing `pnpm-lock.yaml` (`git status` shows no new change to
it), and `packages/adapters/node_modules/oidc-client-ts/package.json` says `"version": "3.5.0"`.

## Steps

1. `timeout 300 pnpm --filter @nanite/adapters test; echo exit=$?`
   **Expect:** `Test Files  11 passed (11)`, `Tests  114 passed (114)`, `exit=0`. The new suites are
   `oidc/toSignedInUser.test.ts` (11), `oidc/oidcIdentity.test.ts` (17) and
   `oidc/oidcManager.test.ts` (3, on the real `UserManager` in Chromium). Before this node: 8 files,
   83 tests.

2. `timeout 300 bash .verification/feat-web-auth/oidc-adapter/plant-oidc-imports.sh; echo exit=$?`

   The script writes one-line files such as `import "oidc-client-ts";` into each layer, lints each
   with `biome lint`, and deletes them again (saved output: `plant-oidc-imports.log`).
   **Expect:**
   - `OK    refused` for `oidc-client-ts` in `packages/use-cases/identity/` (bare and a subpath),
     `apps/web/src/`, `packages/components/`, `packages/widgets/` and `packages/features/`;
   - `OK    accepted` for `oidc-client-ts` in `packages/adapters/oidc/` (source and test) and in a
     `packages/adapters/http/*.contract.test.ts`;
   - `OK    refused` for `react` and `hono` in adapters and use-cases, and in an adapters contract
     test (the split overrides kept their other bans);
   - `OK    no planted file is left behind`, then `all cases OK` and `exit=0`;
   - afterwards `git status --porcelain` lists no `*-plant*.ts` file.

3. `(cd packages/adapters && timeout 60 node --input-type=module < ../../.verification/feat-web-auth/oidc-adapter/library-probe.mjs); echo exit=$?`

   The script runs the installed `oidc-client-ts` against a fake Keycloak (a replaced `fetch`) and
   prints what the library does (saved output: `library-probe.log`). **Expect** every check line to
   start `OK`, the last line `all probes OK`, and `exit=0`. In particular:
   - `(d) a reused callback URL rejects: its state was removed from storage`;
   - `(b) with Keycloak stopped, signoutRedirect still navigates to the cached end-session endpoint
     and resolves (no fetch made)`, and `(b) and the User was removed first`;
   - after a reload: `(a) signoutRedirect rejects when discovery cannot be fetched` and `(a) yet the
     User was already removed: removeUser runs before the discovery fetch`;
   - `(d) a callback with ?error=… rejects (ErrorResponse) and stores no User`;
   - `(c) pagehide does not settle it` and `(c) pageshow RESOLVES signinRedirect (it never rejects)`.

4. `timeout 1200 bash .verification/feat-web-auth/oidc-adapter/red-runs.sh; echo exit=$?`
   (optional, about a minute)
   **Expect:** every block ends `--- RED (exit 1)` and `--- restored: cmp says … byte-identical`;
   the last lines are `every bug went red and every file was restored` and `exit=0`; `git status`
   shows the same changes as before the run.

5. `timeout 600 pnpm code-check; echo exit=$?`
   **Expect:** no diagnostics, every package's tests pass, `exit=0` (saved output: `code-check.log`).

## Not covered

- The real Keycloak round trip through `createOidcManager`'s settings (redirect URI, post-logout
  URI, scope, silent renew): that is `web-wiring`'s manual check on `:5173`.
- The app wiring (`main.tsx`, `SessionStateProvider`) and the header, which belong to `web-wiring`.
- The bfcache behaviour in a real browser: step 3 runs the library's own navigator code with a fake
  `window`, not Chrome's back/forward cache.
