# Run log: public and authed shells

## Repo profile

- Default branch: `main` (at `6fd1831`). Branch naming: `feat/<slug>` (plan names `feat/public-and-authed-shells`).
- Install: `pnpm install`. Check: `pnpm fmt`, then `pnpm code-check` (exit 0, no warnings). Service and client-adapter changes also need `pnpm test:slow` (Docker).
- Dev server: `pnpm dev` (Vite, port 5173, strict; Keycloak only accepts 5173). API: `pnpm dev:api` (8787) with `docker compose -f services/api/compose.yaml up -d --wait`.
- Tests: Vitest (browser mode in Chromium for packages and app; Node for `test:slow`).
- Sign-off: `By: Agent 47 (session-01djugxd)` only.

## Events

- 2026-12-12T17:50 Vetted plan revision 3 against code: current-state facts hold (Shell links, routes, sessionReducer clears `user` on `signInCompleting`, callback test asserts `["handleSignInCallback","storedUser"]`, contract test `unusedOnPurpose`). No stop condition. Gaps: plan path is `.scratch/…`; A15/A16/A24 run by orchestrator at the end.
- 2026-12-12T17:56 Probed Keycloak risk: `nanite-dev` token for alice carries `preferred_username: "alice"`. Risk cleared for `nanite-dev`; `nanite-web` confirmed in A15.
- 2026-12-12T17:57 Cut `feat/public-and-authed-shells` from `main` 6fd1831.
- 2026-12-12T18:03 Baseline: `pnpm code-check` exit 0 (lib 6, components 34, use-cases 245, adapters 144, widgets 41, features 71, app-web 46); `pnpm test:slow` exit 0 (service-api 47, adapters contract 23). Logs `00-baseline.log`, `00-baseline-slow.log`.
- 2026-12-12T18:04 Path: FULL. Five pieces, ~1,500–2,500 lines across a service, two packages and the app; `api-manifest` and `domain` run in parallel, and `docs` alongside `web-shells`.
- 2026-12-12T18:04 DAG: deviated from plan's piece table: `docs` depends only on `adapters` (shell names fixed by plan), so it runs in wave 3 with `web-shells`.
