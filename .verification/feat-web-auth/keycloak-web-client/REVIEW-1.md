# Review 1: keycloak-web-client

VERDICT: APPROVE

## Findings

No blockers and no should-fix findings.

- **nit**: `MANUAL_TEST_STEPS.md:46-47` (step 3). "Signing in then goes to `:5173/auth/callback`,
  which shows nothing until `web-wiring` lands" is not something a tester can check. With no dev
  server on 5173, the browser shows a connection error. With one running, the web app renders
  whatever it does for an unknown route. Either way the tester can't tell whether the step passed.
  Suggested wording: "the browser's address bar shows
  `http://localhost:5173/auth/callback?state=x&...&code=...`; the page itself may be an error until
  `web-wiring` lands."
- **nit (process, not the node)**: I could not reproduce any red test myself (see "Red tests"
  below). The orchestrator may want to run one before accepting the node.

## What I checked

**Scope.** The diff against `feat/web-auth` touches only `services/api/keycloak/nanite-realm.json`
and `services/api/compose.yaml`, plus the untracked evidence folder. Both files match the node's row.
Nothing in the diff belongs to another node.

**Against plan §1.** The `nanite-web` client in the diff matches the plan's JSON field for field:
- `publicClient`, `standardFlowEnabled`, `directAccessGrantsEnabled: false` and
  `implicitFlowEnabled: false`.
- The exact `redirectUris` and `webOrigins`.
- The attributes `pkce.code.challenge.method: S256` and `post.logout.redirect.uris`.
- An audience mapper identical to `nanite-dev`'s.

There are no wildcards. The compose comment describes both clients accurately and uses the glossary
term **User**.

**Deviations.**
- Moving the jsonc comments into `compose.yaml` is right: the realm file is plain JSON, and §1 asks
  for compose comments anyway.
- The extra checks (implicit flow, `plain` method, CORS, audience, post-logout URI) go beyond the
  row's list, but §1 asks for each of them.
- Neither deviation blocks a later node. `web-wiring` gets the exact `:5173` URIs that plan
  deviation 2 relies on.

**Correctness, on the shared Keycloak.** Its bind mount is this worktree's
`services/api/keycloak/`. I ran `check-web-client.sh` against it: 15 PASS lines, `ALL PASS`,
`exit=0`. The output matches `check-web-client.log` line for line, including:
- the missing-challenge error redirect, which carries no `code`;
- `PKCE verification failed: Code mismatch` for a wrong verifier;
- a `nanite-web` token with `aud: "nanite-api"`, `azp: "nanite-web"` and the pinned `iss`;
- the logout refusal for `evil.example`;
- `nanite-dev` still issuing tokens.

I read the script. Each check asserts the refusal itself (status, error code, and no `code=` or
`access_token`), not just a status code, so a misconfigured client cannot pass by accident.

**Check commands, run by me in the worktree.**
- `timeout 300 pnpm code-check`: exit 0, with no warning or error diagnostics in the output.
- `timeout 300 pnpm test:slow`: exit 0. services/api passed 47/47 and packages/adapters 20/20, the
  same as the baseline and as `test-slow.log`.

**Red tests.** I read all 8 logs in `red-tests.md`. Each log:
- names its one-line `jq` bug;
- shows `up exit=0`;
- fails exactly the checks that bug should fail (for example, a wildcard `redirectUris` fails only
  the wrong-redirect check, and dropping `webOrigins` gets `Invalid origin`);
- ends with `restored-identical`.

The final green run against the current file confirms the restore.

I could not reproduce any of them myself. Doing so means starting Keycloak on a broken realm. I may
not recreate the shared container from a scratch copy, and the permission system denied a separate
private container (`review-kc-web` on port 8189), so I did not try another route. Instead, on a
throwaway Keycloak started from a scratch realm with `KC_HOSTNAME` set to its own port, I would run:
- red 1, deleting `pkce.code.challenge.method`: expect the two missing/plain challenge checks to
  FAIL;
- red 3, setting `redirectUris = ["*"]`: expect the wrong-redirect check to FAIL with 200;
- red 6, setting `webOrigins = []`: expect `Invalid origin` and the CORS check to FAIL.

**Manual test steps.** Every behaviour the node adds has a step:
- steps 1-2 cover the recreate and every client rule;
- steps 3-4 cover the browser login page and the wrong-URI error page;
- step 5 covers the compose comments;
- step 6 covers the slow tests.

The Expect lines match the real output: "Sign in to nanite", the odd `HTTP 400 ,` spacing, 15 PASS
lines, and 47 + 20 tests. The steps keep to the shared-resource rules (no `down`, no `database`).

**Hand-off.** `HANDOFF.md` tells `web-wiring` four things it needs:
- recreate Keycloak from its own checkout;
- errors from the auth endpoint come back on the callback URL (in the fragment for the implicit
  flow);
- a wrong `redirect_uri` never returns to the app;
- the token claims, and the exact post-logout URI.

**Evidence.** Every claim in `SUMMARY.md` is backed by a log in the folder: `up-wait.log`,
`check-web-client.log`, `red1-8.log`, `test-slow.log`, the baseline log and `code-check.log`
(exit 0). Its "Unverified" section is honest about two gaps: logout with an `id_token_hint`, and
refresh renewal. There are no screenshots.

**Process hygiene.** I started no processes that are still running and left no containers behind.
The shared Keycloak is untouched.
