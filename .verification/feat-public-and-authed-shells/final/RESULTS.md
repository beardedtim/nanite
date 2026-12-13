# Final verification on `6d21a89` (feature branch HEAD, all five nodes merged)

Run by the orchestrator, 2026-12-12, from the main checkout with no worktrees, re-running every
check rather than reusing node results.

| Id  | Result | What was seen                                                                                                                                          | Evidence                                    |
| --- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| A1  | PASS   | `v0.test.ts` 27 passed: 200 body, three `sub` fallbacks, 11 × 401, 2 × 500, all on `/v0/manifest`                                                       | `A1-v0-verbose.log`, `A26-test-slow.log`    |
| A2  | PASS   | grep for `v0/hello` in services, packages, apps: no output, exit 1                                                                                      | `A2-grep.log`                               |
| A3  | PASS   | contract 37 passed, every named Manifest case present                                                                                                  | `A3-A23-contract-verbose.log`               |
| A4  | PASS   | `GET /v0/unused` → fails naming it; `/v0/manifests` → "the client uses a route the API does not offer: GET /v0/manifests"; both restores `cmp identical` | `A4-probes.log`                             |
| A5  | PASS   | 23 manifest tests passed                                                                                                                               | `A5-domain.log`                             |
| A6  | PASS   | 6 `createOidcAccessToken` tests passed                                                                                                                 | `A6-A22-adapters.log`                       |
| A7  | PASS   | app tests 61 passed incl. sign-in prompt test; browser: signed out on `/notes` shows the prompt                                                         | `A7-A14-A18-A21-app.log`, `A15-1-…jpg`      |
| A8  | PASS   | held-Manifest test passed                                                                                                                              | `A7-A14-A18-A21-app.log`                    |
| A9  | PASS   | Assistant-only Manifest test passed                                                                                                                    | `A7-A14-A18-A21-app.log`                    |
| A10 | PASS   | public-pages tests passed                                                                                                                              | `A7-A14-A18-A21-app.log`                    |
| A11 | PASS   | failed-Manifest tests passed                                                                                                                           | `A7-A14-A18-A21-app.log`                    |
| A12 | PASS   | sign-out test passed                                                                                                                                   | `A7-A14-A18-A21-app.log`                    |
| A13 | PASS   | Manifest-name test passed                                                                                                                              | `A7-A14-A18-A21-app.log`                    |
| A14 | PASS   | 61 passed; test diff read: changes only for sign-in, the Manifest, the renamed shell; no assertion removed                                              | `A7-…-app.log`, `../web-shells/orchestrator/step12-test-diff.log` |
| A15 | PASS   | real Keycloak sign-in as alice → Notes, links Home, Notes, Assistant, About, Account "alice"; `GET /api/v0/manifest` 200; `API_PROXY_TARGET=http://localhost:1` → the alert | `A15-*.jpg`, `A16-keycloak-token.log`       |
| A16 | PASS   | real alice token → `"name":"alice"` direct and through the proxy; no token → 401                                                                       | `A16-keycloak-token.log`                    |
| A17 | PASS   | all greps match; Section _Avoid_ line; ADR focus and `pnpm dev` consequences; app files the docs name exist                                              | `A17-greps.log`, `docs-app-files.log`       |
| A18 | PASS   | callback test unchanged `identity.calls`, Manifest `calls` 1; same-User re-sign-in `calls` 2                                                            | `A7-A14-A18-A21-app.log`                    |
| A19 | PASS   | `pnpm fmt` changed no source; `pnpm code-check` exit 0, no warnings                                                                                    | `A19-code-check.log`                        |
| A20 | PASS   | `.env.example` documents both variables, defaults, CORS, API needed; tracked                                                                            | `A20.log`                                   |
| A21 | PASS   | `loading-a-page.test.tsx` 2 passed                                                                                                                     | `A7-A14-A18-A21-app.log`                    |
| A22 | PASS   | 13 `createInMemoryManifestApi` tests passed                                                                                                            | `A6-A22-adapters.log`                       |
| A23 | PASS   | Bearer, trailing-slash and repeated-Section contract tests passed                                                                                     | `A3-A23-contract-verbose.log`               |
| A24 | PASS   | `.env.local` target → proxy 502 and the alert; `VITE_API_BASE_URL=http://localhost:8787` → browser calls `:8787/v0/manifest`, refused by CORS, the alert | `A24-envlocal-curl.log`; network log quoted in `../LOG.md` |
| A25 | PASS   | no change under features, widgets, components, lib; every changed file is named by the plan, an accepted deviation, or evidence                         | `A25-diffstat.log`                          |
| A26 | PASS   | `pnpm test:slow` exit 0: api 50, adapters 37                                                                                                           | `A26-test-slow.log`                         |

Caveat on A15: the browser tool lists requests without headers. The `Authorization: Bearer` header is
shown by the API answering 200 (it answers 401 to the same request without a token, `A16-keycloak-token.log`),
not by reading the header itself.
