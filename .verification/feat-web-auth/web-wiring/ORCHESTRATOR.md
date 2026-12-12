# Orchestrator acceptance: web-wiring

Run by the orchestrator in the worktree, 2026-12-11, after review 2 (APPROVE), against the real
Keycloak (healthy, merged realm) on http://localhost:5173. Logs and screenshots in `orchestrator/`;
my own script `orchestrator/steps.mjs` drives steps 2–12 exactly as `MANUAL_TEST_STEPS.md` writes
them, with headless Chromium (video `orchestrator/orchestrator-flow.webm`, log `orchestrator/steps.log`).

| Step | Result | What I saw |
| ---- | ------ | ---------- |
| 1. app tests | PASS | 8 files, 44 tests, `exit=0` (`orchestrator/step1.log`) |
| 2. /notes signed out | PASS | Sign in at the right; header 49px before and after it appeared (`s02-signed-out.png`) |
| 3. Back from Keycloak's login | PASS | back on /notes, Sign in enabled, no alert (`s03a-keycloak.png`, `s03b-back-from-keycloak.png`). Playwright's Chromium reloads rather than restoring from the bfcache; the implementer's Chrome check covers the bfcache path |
| 4. sign in from /notes?x=1 | PASS | landed on /notes?x=1 with alice and Sign out (`s04-signed-in-on-notes.png`, opened) |
| 5. Back after signing in | PASS | Home, still alice, no alert; second Back to /notes?x=1 (the page before sign-in) (`s05a-back-after-sign-in.png`) |
| 6. reload | PASS | still alice (`s06-reloaded.png`) |
| 7. new tab | PASS | /about shows Sign in; clicking it returns to /about as alice with no password page (`s07a…`, `s07b…`) |
| 8. token at the API | PASS | `HTTP/1.1 200 OK`, `{"message":"Hello, world!","userId":"86e86070-…"}` matching the token's `sub`; 401 without it (`steps.log`, `dev-api.log`) |
| 9. Sign out | PASS | back to / with Sign in; Sign in asks for the password; signed in again (`s09a…`, `s09b…`) |
| 10. Keycloak stopped, reload, Sign out | PASS | reload kept alice; Sign out shows Sign in, no alert, no `oidc.user:` key (`s10a…`, `s10b…`) |
| 11. failed callback | PASS | heading, the line, Go to Home → /, header alert beside Sign in (`s11-callback-failed.png`, opened) |
| 12. Sign in from the failure page | PASS | landed on / as alice. Keycloak did not ask for the password (its SSO session outlived step 10), as the amended wording says |

- **Red test (mine):** made `SessionStateProvider` run each use-case directly instead of through
  the serial queue: "finishes signing in at the callback and returns to the page the User started
  on" and "goes Home, still signed in, when a used callback is opened again" FAILED. Restored; `cmp`
  identical (`orchestrator/red-orchestrator.log`).
- **Diff read:** App, main (module-scope OIDC identity, no `oidc-client-ts` import), routes,
  `paths.ts`, Shell (`returnPath`, header layout, `AccountContext`), SessionStateProvider (one
  queue, nothing awaits sign-in/out), sessionStoreContext, AuthCallbackScreen, renderApp, the two
  test files, GLOSSARY (Identity section) and ADR 0003.
- **Check command:** `pnpm code-check` exit 0, no diagnostics; app-web 44 (`orchestrator/code-check.log`).
- **Review decisions:** round 1: 1, 2, 4–8 fixed; 3 and 9 follow-ups. Round 2: nit 10 (trailing
  slash) moved to follow-ups; nits 11 (step 12 wording) and 12 (SUMMARY numbering) fixed by the
  orchestrator.
- Processes: dev server stopped (port 5173 free), `pnpm dev:api` stopped; Keycloak left running.
