# DAG: public and authed shells

| Node           | Criteria                        | Builds                                                                                                                                                                                                                        | Touches                                                                                                                                                       | Depends on             |
| -------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `api-manifest` | A1 (service part), A16 (code)   | `User.name` from `preferred_username` (else `sub`); `GET /v0/manifest` via `manifestFor(user)` in `src/manifest/manifest.ts`; `GET /v0/hello` removed; `v0.test.ts` moved to `/v0/manifest`                                 | `services/api/src/**`, `services/api/test/v0.test.ts`, `services/api/test/tokens.ts`                                                                         | none                   |
| `domain`       | A5                              | `packages/use-cases/manifest/`: `Manifest`, `SectionId`, `ManifestApi`/`ManifestError`/`ManifestPorts`, `ManifestEvent`, `loadManifest` (+ safety net, message constants), `manifestReducer`; exports; tests                 | `packages/use-cases/manifest/**`, `packages/use-cases/index.ts`                                                                                              | none                   |
| `adapters`     | A2, A3, A4, A6, A22, A23        | `AccessTokenSource`; `OidcUser.access_token` and `createOidcAccessToken`; `createHttpManifestApi`; `createInMemoryManifestApi`; contract test layout (`http/test/contract.ts`, `http/test/routeOwners.ts`, `http/routes.contract.test.ts`, `http/httpManifestApi.contract.test.ts`); exports; tests | `packages/adapters/**` except `AGENTS.md`                                                                                                                     | `domain`, `api-manifest` |
| `web-shells`   | A7–A14, A18, A21 (and code for A15, A20, A24) | `vite.config.ts` proxy via `loadEnv`; `src/config.ts`, `src/vite-env.d.ts`, `.env.example`; `AppAdapters.manifest`; `main.tsx` wiring; `ManifestStateProvider`/`manifestStoreContext`; `src/sections.ts`; `Header`, `PublicShell`, `AuthedShell`, sign-in prompt, loading screen; routes; app tests and `renderApp` | `apps/web/**`                                                                                                                                                | `domain`, `adapters`   |
| `docs`         | A17                             | `.docs/ARCHITECTURE.md` (shells), `.docs/TESTING.md` (route ownership), `.docs/GLOSSARY.md` (Manifest, Section), ADR 0005, `packages/adapters/AGENTS.md`                                                                      | `.docs/**`, `packages/adapters/AGENTS.md`                                                                                                                    | `adapters`             |

A15, A16 (end to end), A19, A24, A25 and A26 are checked by the orchestrator on the final commit.

## Edges

- `adapters` → `domain`: the adapters implement the `ManifestApi` port and use `Manifest`, `SectionId`, `ManifestError` types the domain creates.
- `adapters` → `api-manifest`: the contract tests run the real `GET /v0/manifest`, and the route-ownership test needs `/v0/hello` gone (A2, A3, A4 can only be shown with the route in place).
- `web-shells` → `domain`: `ManifestStateProvider` runs `loadManifest` and `manifestReducer`.
- `web-shells` → `adapters`: `main.tsx` and `renderApp` use `createHttpManifestApi`, `createOidcAccessToken`, `createInMemoryManifestApi`.
- `docs` → `adapters`: `TESTING.md` and `packages/adapters/AGENTS.md` describe the contract files and `routeOwners.ts` the adapters node creates. No edge to `web-shells`: the shell file names, the two variables and their defaults are fixed by the plan, and no doc file is touched by `web-shells`. The orchestrator re-reads the docs against the merged code in step 7.

## Waves

1. `api-manifest`, `domain`
2. `adapters`
3. `web-shells`, `docs`
