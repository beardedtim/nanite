# Red runs: oidc-adapter

`red-runs.sh` applies each bug below to the file named, runs the guarding suite, restores the file
from a backup and checks it with `cmp`. Full output: `red-runs.log` (exit 0: every bug went red and
every file was restored byte-identical). Excerpts are the failure counts from that log.

| Behaviour | Bug (file: change) | Went red | Restored |
| --- | --- | --- | --- |
| Name falls back to `sub` | `toSignedInUser.ts`: `?? profile.sub` → `?? ""` | `toSignedInUser.test.ts`: 3 failed (missing, empty, non-string username) | cmp identical |
| Empty `sub` refused | `toSignedInUser.ts`: `z.string().min(1)` → `z.string()` for `sub` | `toSignedInUser.test.ts`: 1 failed ("refuses a profile whose sub is empty") | cmp identical |
| `storedUser` is undefined with no User | `oidcIdentity.ts`: `return;` → `return { id: "", name: "" };` | `oidcIdentity.test.ts`: 4 failed | cmp identical |
| Expired stored User counts as none | `oidcIdentity.ts`: drop `\|\| user.expired === true` | `oidcIdentity.test.ts` + `oidcManager.test.ts`: 2 failed (fake and real `UserManager`) | cmp identical |
| `returnTo` goes out in `state` | `oidcIdentity.ts`: `{ state: returnTo }` → `{ state: "/" }` | `oidcIdentity.test.ts`: 3 failed | cmp identical |
| `returnTo` comes back from `User.state` | `oidcIdentity.ts`: `returnTo: home` always | `oidcIdentity.test.ts`: 2 failed | cmp identical |
| `returnTo` is `/` with no state | `oidcIdentity.ts`: fallback `home` → `""` | `oidcIdentity.test.ts`: 1 failed | cmp identical |
| One manager call per callback URL (StrictMode) | `oidcIdentity.ts`: `if (handled?.url !== url)` → `if (true)` | `oidcIdentity.test.ts`: 3 failed (both calls, later call, failing callback) | cmp identical |
| A new URL is handled afresh | `oidcIdentity.ts`: `handled?.url !== url` → `handled === undefined` | `oidcIdentity.test.ts`: 1 failed ("handles a callback at a new URL afresh") | cmp identical |
| Callback profile read through `toSignedInUser` | `oidcIdentity.ts`: a hard-coded User instead | `oidcIdentity.test.ts`: 1 failed ("rejects when the callback's User has no subject") | cmp identical |
| `endSession` removes the User when `signoutRedirect` rejects | `oidcIdentity.ts`: delete `await manager.removeUser()` from `finally` | `oidcIdentity.test.ts`: 1 failed | cmp identical |
| `endSession` signs out at the provider | `oidcIdentity.ts`: `await manager.signoutRedirect()` → `await Promise.resolve()` | `oidcIdentity.test.ts`: 2 failed | cmp identical |
| Real manager keeps the session in `sessionStorage` | `oidcManager.ts`: `sessionStorage` → `localStorage` | `oidcManager.test.ts`: 2 failed | cmp identical |
| Lint: use-cases refuse `oidc-client-ts` | `biome.jsonc`: remove the ban from the use-cases override | `plant-oidc-imports.sh`: 2 FAIL (bare and subpath import in use-cases) | cmp identical |
| Lint: components refuse it | `biome.jsonc`: remove the ban from the components override | plant script: 1 FAIL (components) | cmp identical |
| Lint: widgets and features refuse it | `biome.jsonc`: remove the ban from the widgets + features override | plant script: 2 FAIL (widgets, features) | cmp identical |
| Lint: apps refuse it | `biome.jsonc`: remove the ban from the `apps/**` + `packages/**` override | plant script: 1 FAIL (`apps/web/src`) | cmp identical |
| Lint: adapters accept it | `biome.jsonc`: add `oidc-client-ts` to the adapters override's `paths` | plant script: 2 FAIL (adapter source and adapter test) | cmp identical |

Notes:

- In the use-cases lint run, Biome still exits 1 because `noUndeclaredDependencies` fires (use-cases
  does not list the package). The plant script counts a case as refused only when
  `noRestrictedImports` reports "The OIDC client belongs to @nanite/adapters.", so this run is red for
  the right reason.
- The contract-test override is not touched; the plant script's "keep their other restrictions"
  cases show it still refuses `hono` and `react` and accepts `oidc-client-ts`.
- `handleSignInCallback` leaving the User stored is the library's behaviour (and the fake's), not the
  adapter's; the adapter test "leaves the User stored after the callback" documents it but no adapter
  bug can turn it red. `library-probe.log` shows the real `signinRedirectCallback` storing the User.
